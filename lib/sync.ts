// lib/sync.ts — Helper sinkronisasi Sheets ↔ Supabase
import crypto from 'crypto';

export type ScanRow = {
  ts: string; // ISO
  value: string;
  actor?: string | null;
  order_id?: string | null;
  warehouse_id?: string | null;
  device_id?: string | null;
  mode?: 'CHECKIN' | 'PICK' | 'PACK' | 'SHIP' | 'POD' | string;
};

export type PingRow = {
  ts: string; // ISO
  device_id?: string | null;
  shipment_id?: string | null;
  route_id?: string | null;
  lat: number;
  lng?: number | null;
  lon?: number | null;
  speed?: number | null;
  battery?: number | null;
};

export function sha256(input: string): string {
  return crypto.createHash('sha256').update(input).digest('hex');
}

export function makeScanChecksum(row: ScanRow): string {
  const k = `${row.mode || 'PICK'}|${row.ts}|${row.device_id || ''}|${row.value || ''}|${row.order_id || ''}`;
  return sha256(k);
}

export function makePingChecksum(row: PingRow): string {
  const lng = typeof row.lng === 'number' ? row.lng : row.lon ?? 0;
  const k = `PING|${row.ts}|${row.device_id || ''}|${row.shipment_id || ''}|${row.lat}|${lng}`;
  return sha256(k);
}

export function normalizeScan(input: any): ScanRow | null {
  try {
    const ts = String(input.ts || new Date().toISOString());
    const value = String(input.value ?? input.code_raw ?? '');
    if (!value) return null;
    const device_id = input.device_id ? String(input.device_id) : null;
    const order_id = input.order_id ? String(input.order_id) : (input.ref_id ? String(input.ref_id) : null);
    const warehouse_id = input.warehouse_id ? String(input.warehouse_id) : null;
    const actor = input.actor ? String(input.actor) : null;
    const mode = input.mode ? String(input.mode) : (input.ref_type ? String(input.ref_type) : 'PICK');
    return { ts, value, actor, order_id, warehouse_id, device_id, mode };
  } catch {
    return null;
  }
}

export function normalizePing(input: any): PingRow | null {
  try {
    const ts = String(input.ts || new Date().toISOString());
    const lat = Number(typeof input.lat === 'string' ? parseFloat(input.lat) : input.lat);
    const lon = input.lon !== undefined ? Number(typeof input.lon === 'string' ? parseFloat(input.lon) : input.lon) : undefined;
    const lng = input.lng !== undefined ? Number(typeof input.lng === 'string' ? parseFloat(input.lng) : input.lng) : undefined;
    if (!Number.isFinite(lat)) return null;
    const device_id = input.device_id ? String(input.device_id) : null;
    const shipment_id = input.shipment_id ? String(input.shipment_id) : null;
    const route_id = input.route_id ? String(input.route_id) : null;
    const speed = input.speed !== undefined ? Number(input.speed) : null;
    const battery = input.battery !== undefined ? Number(input.battery) : null;
    return { ts, device_id, shipment_id, route_id, lat, lon, lng, speed, battery };
  } catch {
    return null;
  }
}

export async function fetchWithRetry(url: string, init: RequestInit, opt: { timeoutMs: number; retries: number }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), opt.timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } catch (e) {
    if (opt.retries > 0) return fetchWithRetry(url, init, { timeoutMs: opt.timeoutMs, retries: opt.retries - 1 });
    throw e;
  } finally {
    clearTimeout(timeout);
  }
}