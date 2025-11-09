// app/api/iot/telemetry/route.ts
import { NextRequest, NextResponse } from 'next/server';
export const runtime = 'nodejs';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { rateLimit } from '../../../../lib/rateLimit';
import { logAudit } from '../../../../lib/audit';
import { validateEnv } from '../../../../scripts/validateEnv';

const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE!;
const IOT_INGEST_TOKEN = process.env.IOT_INGEST_TOKEN!; // shared secret for device ingestion (Authorization: Bearer <token>)

const TelemetrySchema = z.object({
  lat: z.number({ required_error: 'lat wajib berupa angka' }).min(-90, { message: 'lat minimal -90' }).max(90, { message: 'lat maksimal 90' }),
  lng: z.number().min(-180, { message: 'lng minimal -180' }).max(180, { message: 'lng maksimal 180' }).optional(),
  lon: z.number().min(-180, { message: 'lon minimal -180' }).max(180, { message: 'lon maksimal 180' }).optional(),
  driver_id: z.string({ required_error: 'driver_id wajib' }).min(2, { message: 'driver_id minimal 2 karakter' }),
  vehicle_id: z.string({ required_error: 'vehicle_id wajib' }).min(1, { message: 'vehicle_id minimal 1 karakter' }),
  shipment_id: z.string().optional(),
  route_id: z.string().optional(),
  speed: z.number().min(0, { message: 'speed minimal 0' }).max(300, { message: 'speed maksimal 300' }).optional(),
  battery: z.number().int({ message: 'battery harus integer' }).min(0, { message: 'battery minimal 0' }).max(100, { message: 'battery maksimal 100' }).optional(),
  ts: z.string().datetime({ message: 'ts harus ISO datetime' }).optional()
});

function isAllowedHeaders(_h: Headers) {
  return true;
}

function corsHeaders(req: NextRequest) {
  const h = new Headers();
  const allowOrigin = process.env.CORS_ALLOW_ORIGIN || '';
  if (allowOrigin) h.set('Access-Control-Allow-Origin', allowOrigin);
  h.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  h.set('Access-Control-Allow-Headers', 'authorization, content-type, x-device-id, x-forwarded-for, x-forwarded-proto, x-forwarded-host, x-forwarded-port, x-real-ip, cf-ray, cf-connecting-ip, x-vercel-id');
  h.set('Vary', 'Origin');
  return h;
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

export async function POST(req: NextRequest) {
  try {
    // Env validation (fail-fast)
    validateEnv();
    const ip = (req.ip ?? req.headers.get('x-forwarded-for') ?? 'anon');

    // Validasi headers custom
    if (!isAllowedHeaders(req.headers)) {
      logAudit({ kind: 'telemetry', status: 'fail', ip, path: req.nextUrl.pathname, reason: 'invalid headers' });
      return NextResponse.json({ error: 'Header tidak diizinkan' }, { status: 400, headers: corsHeaders(req) });
    }

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE) {
      return new NextResponse('Server misconfigured', { status: 500, headers: corsHeaders(req) });
    }
    // Wajib Bearer
    const auth = req.headers.get('authorization') || '';
    const bearer = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!bearer || bearer !== IOT_INGEST_TOKEN) {
      logAudit({ kind: 'telemetry', status: 'fail', ip, path: req.nextUrl.pathname, reason: 'unauthorized' });
      return new NextResponse('Unauthorized', { status: 401, headers: corsHeaders(req) });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = TelemetrySchema.safeParse(body);
    if (!parsed.success) {
      logAudit({ kind: 'telemetry', status: 'fail', ip, path: req.nextUrl.pathname, reason: 'invalid body' });
      return NextResponse.json({ error: 'invalid body', details: parsed.error.flatten() }, { status: 400, headers: corsHeaders(req) });
    }
    const { shipment_id, route_id, lat, lon, lng, speed, battery, ts, driver_id, vehicle_id } = parsed.data;
    const lonValue = typeof lng === 'number' ? lng : lon!;

    // Rate-limit key: driver_id
    {
      const limit = Number(process.env.RATE_LIMIT_LIMIT || process.env.RATE_LIMIT_MAX || 60);
      const windowSec = Number(process.env.RATE_LIMIT_WINDOW || process.env.RATE_LIMIT_WINDOW_S || 60);
      const dKey = `driver:${driver_id}:${req.nextUrl.pathname}`;
      const rl = await rateLimit(dKey, limit, windowSec);
      if (!rl.success) return new NextResponse('Driver rate limit exceeded', { status: 429, headers: corsHeaders(req) });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE, { auth: { persistSession: false } });
    const payload = {
      device_id: (req.headers.get('x-device-id') || 'HP-DRIVER'),
      driver_id: typeof driver_id === 'string' ? driver_id : null,
      vehicle_id: typeof vehicle_id === 'string' ? vehicle_id : null,
      shipment_id: shipment_id || null,
      route_id: route_id || null,
      lat, lon: lonValue,
      speed: typeof speed === 'number' ? speed : null,
      battery: typeof battery === 'number' ? battery : null,
      ts: ts || new Date().toISOString()
    };

    const { error } = await supabase.from('tracking_ping').insert(payload);
    if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders(req) });

    logAudit({ kind: 'telemetry', status: 'success', ip, path: req.nextUrl.pathname, driver_id, device_id: req.headers.get('x-device-id'), reason: null });
    return NextResponse.json({ ok: true }, { status: 200, headers: corsHeaders(req) });
  } catch (e:any) {
    console.warn('[iot/telemetry] error:', e?.message || e);
    logAudit({ kind: 'telemetry', status: 'fail', ip: (req.ip ?? req.headers.get('x-forwarded-for') ?? 'anon'), path: req.nextUrl.pathname, reason: e?.message || 'error' });
    return NextResponse.json({ error: e?.message || 'error' }, { status: 500, headers: corsHeaders(req) });
  }
}
