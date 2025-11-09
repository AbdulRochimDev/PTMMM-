// app/api/sync/pull-from-sheets/route.ts — Tarik laporan dari Sheets → upsert ke Supabase (idempotent)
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
  // Izinkan hanya custom header: x-device-id, x-forwarded-for. Header default browser diabaikan.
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
    if (process.env.SYNC_SHEETS_TO_SUPABASE !== 'true') {
      return NextResponse.json({ ok: false, error: 'sync disabled' }, { status: 403 });
    }

    // Rate limit IP
    const limit = Number(process.env.RATE_LIMIT_LIMIT || process.env.RATE_LIMIT_MAX || 60);
    const windowSec = Number(process.env.RATE_LIMIT_WINDOW || process.env.RATE_LIMIT_WINDOW_S || 60);
    const { success } = await rateLimit(`${ip}:${path}`, limit, windowSec);
    if (!success) return new NextResponse('Rate limit exceeded', { status: 429 });

    // Validasi headers
    if (!isAllowedHeaders(req.headers)) {
      return NextResponse.json({ error: 'Header tidak diizinkan' }, { status: 400 });
    }

    // Bearer untuk job (gunakan IOT_INGEST_TOKEN sebagai shared secret admin sederhana)
    const auth = req.headers.get('authorization') || '';
    const bearer = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!bearer || bearer !== IOT_INGEST_TOKEN) {
      logAudit({ kind: 'sync_pull', status: 'fail', ip, path, reason: 'unauthorized' });
      return new NextResponse('Unauthorized', { status: 401 });
    }

    // Ambil laporan langsung dari GAS
    const url = `${GS_WEBAPP_URL.replace(/\/$/, '')}/report?token=${encodeURIComponent(GS_WEBAPP_TOKEN)}`;
    const res = await fetchWithRetry(url, { method: 'GET', headers: { 'Accept': 'application/json' }, cache: 'no-store' }, { timeoutMs: 6000, retries: 2 });
    if (!res.ok) {
      const text = await res.text().catch(() => 'upstream error');
      logAudit({ kind: 'sync_pull', status: 'fail', ip, path, reason: `upstream ${res.status} ${text.slice(0,120)}` });
      return NextResponse.json({ error: 'bad upstream' }, { status: 502 });
    }
    const raw = await res.json().catch(() => null);
    if (!raw) {
      logAudit({ kind: 'sync_pull', status: 'fail', ip, path, reason: 'invalid json' });
      return NextResponse.json({ error: 'invalid upstream json' }, { status: 502 });
    }

    const scans: any[] = Array.isArray(raw.scans) ? raw.scans : [];
    const pings: any[] = Array.isArray(raw.lastPingPerDriver) ? raw.lastPingPerDriver : [];

    const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE, { auth: { persistSession: false } });

    let insertedScans = 0, skippedScans = 0, insertedPings = 0, skippedPings = 0;

    // Proses scan_event: map ke skema tabel (id, ref_type, ref_id, code_raw, ok, ts)
    for (const s of scans) {
      const row = normalizeScan(s);
      if (!row) { skippedScans++; continue; }
      const checksum = makeScanChecksum(row);
      try {
        // Upsert menggunakan id=checksum agar idempotent
        const payload = {
          id: checksum,
          ref_type: row.mode || 'PICK',
          ref_id: row.order_id || null,
          code_raw: row.value,
          ok: true,
          ts: row.ts
        };
        const { error } = await sb.from('scan_event').upsert(payload, { onConflict: 'id' });
        if (error) throw error;
        insertedScans++;
      } catch (e: any) {
        // Jika gagal (mis. constraint), anggap duplikat dan skip
        skippedScans++;
      }
    }

    // Proses tracking_ping: tidak ada id unik; lakukan insert jika belum ada (best-effort)
    for (const p of pings) {
      const row = normalizePing(p);
      if (!row) { skippedPings++; continue; }
      const checksum = makePingChecksum(row);
      // Coba deteksi duplikat sederhana: cari baris dengan ts persis dan device_id sama
      try {
        const { data: dup } = await sb
          .from('tracking_ping')
          .select('id')
          .eq('device_id', row.device_id)
          .eq('ts', row.ts)
          .limit(1);
        if (dup && dup.length > 0) { skippedPings++; continue; }
      } catch {}
      try {
        const lng = typeof row.lng === 'number' ? row.lng : row.lon!;
        const payload = {
          device_id: row.device_id,
          shipment_id: row.shipment_id || null,
          route_id: row.route_id || null,
          lat: row.lat,
          lon: lng,
          speed: row.speed ?? null,
          battery: row.battery ?? null,
          ts: row.ts
        };
        const { error } = await sb.from('tracking_ping').insert(payload);
        if (error) throw error;
        insertedPings++;
      } catch (e: any) {
        skippedPings++;
      }
    }

    logAudit({ kind: 'sync_pull', status: 'success', ip, path, reason: `scans+${insertedScans}/skip${skippedScans} pings+${insertedPings}/skip${skippedPings}` });
    return NextResponse.json({ ok: true, insertedScans, skippedScans, insertedPings, skippedPings });
  } catch (e: any) {
    logAudit({ kind: 'sync_pull', status: 'fail', ip, path, reason: e?.message || 'error' });
    return NextResponse.json({ ok: false, error: e?.message || 'error' }, { status: 500 });
  }
}