// app/api/sheets/ping/route.ts
import { NextRequest, NextResponse } from 'next/server';
export const runtime = 'nodejs';
import { z } from 'zod';
import { rateLimit } from '../../../../lib/rateLimit';
import { validateEnv } from '../../../../scripts/validateEnv';
import { logAudit } from '../../../../lib/audit';

const GS_WEBAPP_URL = process.env.GS_WEBAPP_URL!;
const GS_WEBAPP_TOKEN = process.env.GS_WEBAPP_TOKEN!;

const PingSchema = z.object({
  lat: z.number({ required_error: 'lat wajib berupa angka' }).min(-90, { message: 'lat minimal -90' }).max(90, { message: 'lat maksimal 90' }),
  lng: z.number().min(-180, { message: 'lng minimal -180' }).max(180, { message: 'lng maksimal 180' }).optional(),
  lon: z.number().min(-180, { message: 'lon minimal -180' }).max(180, { message: 'lon maksimal 180' }).optional(),
  driver_id: z.string({ required_error: 'driver_id wajib' }).min(2, { message: 'driver_id minimal 2 karakter' }),
  vehicle_id: z.string({ required_error: 'vehicle_id wajib' }).min(1, { message: 'vehicle_id minimal 1 karakter' }),
  speed: z.number().min(0, { message: 'speed minimal 0' }).max(300, { message: 'speed maksimal 300' }).optional(),
  battery: z.number().int({ message: 'battery harus integer' }).min(0, { message: 'battery minimal 0' }).max(100, { message: 'battery maksimal 100' }).optional(),
  ts: z.string().datetime({ message: 'ts harus ISO datetime' }).optional()
});

// Header validator yang tidak memblokir header bawaan Vercel/CDN.
// Fokus validasi pada Authorization (jika diperlukan di endpoint lain) dan body schema.
function isAllowedHeaders(_h: Headers) {
  return true;
}

async function fetchWithRetry(url: string, init: RequestInit & { cache?: RequestCache }, opts: { timeoutMs?: number; retries?: number } = {}) {
  const { timeoutMs = 4000, retries = 2 } = opts;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { ...init, signal: controller.signal });
      clearTimeout(timer);
      return res;
    } catch (e) {
      clearTimeout(timer);
      if (attempt === retries) throw e;
      await new Promise(r => setTimeout(r, 300 * Math.pow(2, attempt))); // backoff ringan
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    validateEnv();

    const ip = (req.ip ?? req.headers.get('x-forwarded-for') ?? 'anon');
    const key = `${ip}:${req.nextUrl.pathname}`;
    const limit = Number(process.env.RATE_LIMIT_LIMIT || process.env.RATE_LIMIT_MAX || 60);
    const windowSec = Number(process.env.RATE_LIMIT_WINDOW || process.env.RATE_LIMIT_WINDOW_S || 60);
    const { success } = await rateLimit(key, limit, windowSec);
    if (!success) return new NextResponse('Rate limit exceeded', { status: 429 });

    if (!isAllowedHeaders(req.headers)) {
      logAudit({ kind: 'ping', status: 'fail', ip, path: req.nextUrl.pathname, reason: 'invalid headers' });
      return NextResponse.json({ error: 'Header tidak diizinkan' }, { status: 400 });
    }

    const json = await req.json().catch(() => ({}));
    const parsed = PingSchema.safeParse(json);
    if (!parsed.success) {
      logAudit({ kind: 'ping', status: 'fail', ip, path: req.nextUrl.pathname, reason: 'invalid body' });
      return NextResponse.json({ error: 'invalid body', details: parsed.error.flatten() }, { status: 400 });
    }

    // Auto-map lon -> lng jika perlu
    const lng = typeof parsed.data.lng === 'number' ? parsed.data.lng : parsed.data.lon;
    if (typeof lng !== 'number') {
      return NextResponse.json({ error: 'lng|lon required (number)' }, { status: 400 });
    }

    const payload = { ...parsed.data, lng };

    // Rate limit per-driver
    const dLimit = Number(process.env.RATE_LIMIT_DRIVER_LIMIT || process.env.RATE_LIMIT_DRIVER_MAX || 60);
    const dWindow = Number(process.env.RATE_LIMIT_DRIVER_WINDOW || process.env.RATE_LIMIT_DRIVER_WINDOW_S || 60);
    const dKey = `driver:${payload.driver_id}:${req.nextUrl.pathname}`;
    const dRes = await rateLimit(dKey, dLimit, dWindow);
    if (!dRes.success) return new NextResponse('Driver rate limit exceeded', { status: 429 });

    const url = `${GS_WEBAPP_URL.replace(/\/$/, '')}/ping?token=${encodeURIComponent(GS_WEBAPP_TOKEN)}`;
    const res = await fetchWithRetry(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      cache: 'no-store'
    }, { timeoutMs: 4000, retries: 2 });

    if (!res.ok) {
      const text = await res.text().catch(() => 'upstream error');
      const status = res.status >= 400 && res.status < 500 ? res.status : 502;
      logAudit({ kind: 'ping', status: 'fail', ip, path: req.nextUrl.pathname, driver_id: payload.driver_id, device_id: req.headers.get('x-device-id'), reason: text || 'bad gateway' });
      return NextResponse.json({ error: text || 'bad gateway' }, { status });
    }
    logAudit({ kind: 'ping', status: 'success', ip, path: req.nextUrl.pathname, driver_id: payload.driver_id, device_id: req.headers.get('x-device-id') });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.warn('[sheets/ping] error:', e?.message || e);
    logAudit({ kind: 'ping', status: 'fail', ip: (req.ip ?? req.headers.get('x-forwarded-for') ?? 'anon'), path: req.nextUrl.pathname, reason: e?.message || 'error' });
    return NextResponse.json({ error: e?.message || 'error' }, { status: 500 });
  }
}