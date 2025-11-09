// app/api/sheets/report/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { validateEnv } from '../../../../scripts/validateEnv';
import { z } from 'zod';
import { rateLimit } from '../../../../lib/rateLimit';
import { logAudit } from '../../../../lib/audit';

const GS_WEBAPP_URL = process.env.GS_WEBAPP_URL!;
const GS_WEBAPP_TOKEN = process.env.GS_WEBAPP_TOKEN!;

// Cache sederhana (TTL ~12 detik) di memory proses
let cache: { data: any; ts: number } | null = null;
const TTL_MS = 12_000;

const ReportSchema = z.object({
  kpiTodayScan: z.number().int().nonnegative().default(0),
  driversActive: z.array(z.any()).default([]),
  scans: z.array(z.object({ ts: z.string(), value: z.any(), actor: z.any(), warehouse_id: z.any() })).default([]),
  lastPingPerDriver: z.array(z.object({ driver_id: z.any().optional(), ts: z.string(), lat: z.number().optional(), lon: z.number().optional() })).default([])
}).passthrough();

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

export async function GET(req: NextRequest) {
  try {
    validateEnv();

    const ip = (req.ip ?? req.headers.get('x-forwarded-for') ?? 'anon');
    const key = `${ip}:${req.nextUrl.pathname}`;
    const limit = Number(process.env.RATE_LIMIT_LIMIT || process.env.RATE_LIMIT_MAX || 60);
    const windowSec = Number(process.env.RATE_LIMIT_WINDOW || process.env.RATE_LIMIT_WINDOW_S || 60);
    const { success } = await rateLimit(key, limit, windowSec);
    if (!success) return new NextResponse('Rate limit exceeded', { status: 429 });

    // Validate allowed x-* headers
    const allowedCustom = new Set(['x-forwarded-for']);
    for (const [k] of req.headers) {
      if (k.startsWith('x-') && !allowedCustom.has(k.toLowerCase())) {
        logAudit({ kind: 'report', status: 'fail', ip, path: req.nextUrl.pathname, reason: 'invalid headers' });
        return NextResponse.json({ error: 'Header tidak diizinkan' }, { status: 400 });
      }
    }

    const now = Date.now();
    if (cache && now - cache.ts < TTL_MS) {
      return NextResponse.json(cache.data);
    }

    const url = `${GS_WEBAPP_URL.replace(/\/$/, '')}/report?token=${encodeURIComponent(GS_WEBAPP_TOKEN)}`;
    const res = await fetchWithRetry(url, { method: 'GET', headers: { 'Accept': 'application/json' }, cache: 'no-store' }, { timeoutMs: 4000, retries: 2 });
    if (!res.ok) {
      const text = await res.text().catch(() => 'upstream error');
      const status = res.status >= 400 && res.status < 500 ? res.status : 502;
      logAudit({ kind: 'report', status: 'fail', ip, path: req.nextUrl.pathname, reason: text || 'bad gateway' });
      return NextResponse.json({ error: text || 'bad gateway' }, { status });
    }
    const raw = await res.json().catch(() => null);
    if (!raw) return NextResponse.json({ error: 'invalid upstream json' }, { status: 502 });
    const parsed = ReportSchema.safeParse(raw);
    const data = parsed.success ? parsed.data : { kpiTodayScan: 0, driversActive: [], scans: [], lastPingPerDriver: [] };
    cache = { data, ts: now };
    logAudit({ kind: 'report', status: 'success', ip, path: req.nextUrl.pathname });
    return NextResponse.json(data);
  } catch (e: any) {
    console.warn('[sheets/report] error:', e?.message || e);
    logAudit({ kind: 'report', status: 'fail', ip: (req.ip ?? req.headers.get('x-forwarded-for') ?? 'anon'), path: req.nextUrl.pathname, reason: e?.message || 'error' });
    return NextResponse.json({ error: e?.message || 'error' }, { status: 500 });
  }
}