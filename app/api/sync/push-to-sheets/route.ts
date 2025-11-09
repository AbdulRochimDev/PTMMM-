// app/api/sync/push-to-sheets/route.ts — Dorong data Supabase → Sheets (idempotent), tandai synced jika memungkinkan
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { validateEnv } from '../../../../scripts/validateEnv';
import { rateLimit } from '../../../../lib/rateLimit';
import { fetchWithRetry, normalizePing, normalizeScan, makePingChecksum, makeScanChecksum } from '../../../../lib/sync';
import { logAudit } from '../../../../lib/audit';

const GS_WEBAPP_URL = process.env.GS_WEBAPP_URL!;
const GS_WEBAPP_TOKEN = process.env.GS_WEBAPP_TOKEN!;
const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE!;
const IOT_INGEST_TOKEN = process.env.IOT_INGEST_TOKEN!;

function isAllowedHeaders(h: Headers) {
  const allowedCustom = new Set(['x-device-id', 'x-forwarded-for']);
  for (const [k] of h) {
    if (k.startsWith('x-') && !allowedCustom.has(k.toLowerCase())) return false;
  }
  return true;
}

export async function POST(req: NextRequest) {
  const ip = req.ip ?? req.headers.get('x-forwarded-for') ?? 'anon';
  const path = req.nextUrl.pathname;
  try {
    validateEnv();
    if (process.env.SYNC_SUPABASE_TO_SHEETS !== 'true') {
      return NextResponse.json({ ok: false, error: 'sync disabled' }, { status: 403 });
    }

    const { success } = await rateLimit(`${ip}:${path}`, Number(process.env.RATE_LIMIT_LIMIT || 60), Number(process.env.RATE_LIMIT_WINDOW || 60));
    if (!success) return new NextResponse('Rate limit exceeded', { status: 429 });
    if (!isAllowedHeaders(req.headers)) return NextResponse.json({ error: 'Header tidak diizinkan' }, { status: 400 });

    const auth = req.headers.get('authorization') || '';
    const bearer = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!bearer || bearer !== IOT_INGEST_TOKEN) {
      logAudit({ kind: 'sync_push', status: 'fail', ip, path, reason: 'unauthorized' });
      return new NextResponse('Unauthorized', { status: 401 });
    }

    const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE, { auth: { persistSession: false } });
    const batchSize = Number(process.env.SYNC_PUSH_BATCH_SIZE || '50');

    // Ambil scan_event yang belum tersinkron (menggunakan kolom synced_to_sheet jika tersedia)
    let scans: any[] = [];
    try {
      const { data } = await sb.from('scan_event').select('*').or('synced_to_sheet.eq.false,synced_to_sheet.is.null').order('ts', { ascending: true }).limit(batchSize);
      scans = data || [];
    } catch {
      // fallback: ambil beberapa baris terbaru
      const { data } = await sb.from('scan_event').select('*').order('ts', { ascending: true }).limit(batchSize);
      scans = data || [];
    }

    // Ambil tracking_ping yang belum tersinkron
    let pings: any[] = [];
    try {
      const { data } = await sb.from('tracking_ping').select('*').or('synced_to_sheet.eq.false,synced_to_sheet.is.null').order('ts', { ascending: true }).limit(batchSize);
      pings = data || [];
    } catch {
      const { data } = await sb.from('tracking_ping').select('*').order('ts', { ascending: true }).limit(batchSize);
      pings = data || [];
    }

    let pushedScans = 0, pushedPings = 0;
    const scanUrl = `${GS_WEBAPP_URL.replace(/\/$/, '')}/scan?token=${encodeURIComponent(GS_WEBAPP_TOKEN)}`;
    const pingUrl = `${GS_WEBAPP_URL.replace(/\/$/, '')}/ping?token=${encodeURIComponent(GS_WEBAPP_TOKEN)}`;

    // Push scans
    for (const s of scans) {
      const row = normalizeScan(s);
      if (!row) continue;
      const checksum = makeScanChecksum(row);
      const payload = { ...row, checksum };
      const res = await fetchWithRetry(scanUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), cache: 'no-store' }, { timeoutMs: 4000, retries: 2 });
      if (res.ok) {
        pushedScans++;
        // Tandai synced jika kolom tersedia
        try { await sb.from('scan_event').update({ synced_to_sheet: true }).eq('ts', row.ts).eq('code_raw', row.value); } catch {}
      }
    }

    // Push pings
    for (const p of pings) {
      const row = normalizePing(p);
      if (!row) continue;
      const checksum = makePingChecksum(row);
      const lng = typeof row.lng === 'number' ? row.lng : row.lon!;
      const payload = { ...row, lng, checksum };
      const res = await fetchWithRetry(pingUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), cache: 'no-store' }, { timeoutMs: 4000, retries: 2 });
      if (res.ok) {
        pushedPings++;
        try { await sb.from('tracking_ping').update({ synced_to_sheet: true }).eq('ts', row.ts).eq('device_id', row.device_id); } catch {}
      }
    }

    logAudit({ kind: 'sync_push', status: 'success', ip, path, reason: `scan=${pushedScans} ping=${pushedPings}` });
    return NextResponse.json({ ok: true, pushedScans, pushedPings });
  } catch (e: any) {
    logAudit({ kind: 'sync_push', status: 'fail', ip, path, reason: e?.message || 'error' });
    return NextResponse.json({ ok: false, error: e?.message || 'error' }, { status: 500 });
  }
}