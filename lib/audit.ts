// lib/audit.ts — Audit log ringan, tanpa payload sensitif
// Catat ke console sebagai default. Opsional kirim ke tabel Supabase `audit_log` jika tersedia.
import { createClient } from '@supabase/supabase-js';

export type AuditEvent = {
  kind: 'scan' | 'ping' | 'telemetry' | 'sync_pull' | 'sync_push' | 'health' | 'other';
  status: 'success' | 'fail';
  path?: string;
  ip?: string;
  device_id?: string | null;
  driver_id?: string | null;
  reason?: string | null; // pesan singkat, tidak boleh berisi payload sensitif
  ts?: string; // ISO
};

function getSupabaseOptClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export async function logAudit(event: AuditEvent) {
  const safe: AuditEvent = {
    kind: event.kind,
    status: event.status,
    path: event.path,
    ip: event.ip,
    device_id: event.device_id ?? null,
    driver_id: event.driver_id ?? null,
    reason: event.reason ? String(event.reason).slice(0, 256) : null,
    ts: event.ts || new Date().toISOString()
  };

  // Console log (write-only, ringkas)
  const msg = `[audit] kind=${safe.kind} status=${safe.status} path=${safe.path || '-'} ip=${safe.ip || '-'} device=${safe.device_id || '-'} driver=${safe.driver_id || '-'} reason=${safe.reason || '-'} ts=${safe.ts}`;
  if (safe.status === 'fail') console.warn(msg); else console.info(msg);

  // Opsional: tulis ke Supabase (tabel audit_log jika ada)
  if (process.env.AUDIT_TO_SUPABASE === 'true') {
    const sb = getSupabaseOptClient();
    if (sb) {
      try {
        // Skema minimal: audit_log(ts timestamptz, kind text, status text, path text, ip text, device_id text, driver_id text, reason text)
        await sb.from('audit_log').insert({
          ts: safe.ts,
          kind: safe.kind,
          status: safe.status,
          path: safe.path,
          ip: safe.ip,
          device_id: safe.device_id,
          driver_id: safe.driver_id,
          reason: safe.reason
        });
      } catch (e: any) {
        // Jangan lempar error; cukup catat saja
        console.warn('[audit] supabase insert failed:', e?.message || e);
      }
    }
  }
}

export function isAuditEnabled(): boolean {
  return process.env.AUDIT_TO_SUPABASE === 'true';
}