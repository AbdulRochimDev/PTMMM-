// app/api/sheets/scan/route.ts
import { NextRequest, NextResponse } from 'next/server';
export const runtime = 'nodejs';
import { z } from 'zod';
import { rateLimit } from '../../../../lib/rateLimit';
import { validateEnv } from '../../../../scripts/validateEnv';
import { logAudit } from '../../../../lib/audit';

const GS_WEBAPP_URL = process.env.GS_WEBAPP_URL!;
const GS_WEBAPP_TOKEN = process.env.GS_WEBAPP_TOKEN!;

const ScanSchema = z.object({
  value: z.string({ required_error: 'value wajib' }).min(1, { message: 'value minimal 1 karakter' }),
  order_id: z.string().optional(),
  warehouse_id: z.enum(['WH-1', 'WH-2'], { required_error: 'warehouse_id wajib' }),
  actor: z.string({ required_error: 'actor wajib' }).min(3, { message: 'actor minimal 3 karakter' }),
  ts: z.string().datetime({ message: 'ts harus ISO datetime' }).optional()
});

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
      logAudit({ kind: 'scan', status: 'fail', ip, path: req.nextUrl.pathname, reason: 'invalid headers' });
      return NextResponse.json({ error: 'Header tidak diizinkan' }, { status: 400 });
    }

    const json = await req.json().catch(() => ({}));
    const parsed = ScanSchema.safeParse(json);
    if (!parsed.success) {
      logAudit({ kind: 'scan', status: 'fail', ip, path: req.nextUrl.pathname, reason: 'invalid body' });
      return NextResponse.json({ error: 'invalid body', details: parsed.error.flatten() }, { status: 400 });
    }

    const url = `${GS_WEBAPP_URL.replace(/\/$/, '')}/scan?token=${encodeURIComponent(GS_WEBAPP_TOKEN)}`;
    // Rate limit per-device
    const deviceId = req.headers.get('x-device-id') || 'HP-DRIVER';
    const dLimit = Number(process.env.RATE_LIMIT_DRIVER_LIMIT || process.env.RATE_LIMIT_DRIVER_MAX || 60);
    const dWindow = Number(process.env.RATE_LIMIT_DRIVER_WINDOW || process.env.RATE_LIMIT_DRIVER_WINDOW_S || 60);
    const dKey = `device:${deviceId}:${req.nextUrl.pathname}`;
    const dRes = await rateLimit(dKey, dLimit, dWindow);
    if (!dRes.success) return new NextResponse('Driver rate limit exceeded', { status: 429 });

    const res = await fetchWithRetry(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(parsed.data),
      cache: 'no-store'
    }, { timeoutMs: 4000, retries: 2 });

    if (!res.ok) {
      const text = await res.text().catch(() => 'upstream error');
      const status = res.status >= 400 && res.status < 500 ? res.status : 502;
      logAudit({ kind: 'scan', status: 'fail', ip, path: req.nextUrl.pathname, device_id: deviceId, reason: text || 'bad gateway' });
      return NextResponse.json({ error: text || 'bad gateway' }, { status });
    }
    logAudit({ kind: 'scan', status: 'success', ip, path: req.nextUrl.pathname, device_id: deviceId });
    return NextResponse.json({ ok: true });
  } catch (e: any) {
    console.warn('[sheets/scan] error:', e?.message || e);
    logAudit({ kind: 'scan', status: 'fail', ip: (req.ip ?? req.headers.get('x-forwarded-for') ?? 'anon'), path: req.nextUrl.pathname, reason: e?.message || 'error' });
    return NextResponse.json({ error: e?.message || 'error' }, { status: 500 });
  }
}