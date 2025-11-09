// app/api/public/tracking/[token]/route.ts — Public tracking dengan penundaan lokasi & pembulatan koordinat
import { NextRequest, NextResponse } from 'next/server';
export const runtime = 'nodejs';
import { createClient } from '@supabase/supabase-js';
import { rateLimit } from '../../../../../lib/rateLimit';
import { validateEnv } from '../../../../../scripts/validateEnv';

const url = process.env.SUPABASE_URL!;
const key = process.env.SUPABASE_SERVICE_ROLE!;

function roundCoord(v: number, decimals: number): number {
  const p = Math.pow(10, decimals);
  return Math.round(v * p) / p;
}

function corsHeaders(req: NextRequest) {
  const h = new Headers();
  const allowOrigin = process.env.CORS_ALLOW_ORIGIN || '';
  if (allowOrigin) h.set('Access-Control-Allow-Origin', allowOrigin);
  h.set('Access-Control-Allow-Methods', 'GET, OPTIONS');
  h.set('Access-Control-Allow-Headers', 'authorization, content-type, x-device-id, x-forwarded-for, x-forwarded-proto, x-forwarded-host, x-forwarded-port, x-real-ip, cf-ray, cf-connecting-ip, x-vercel-id');
  h.set('Vary', 'Origin');
  return h;
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}

export async function GET(req: NextRequest, ctx: { params: { token: string } }) {
  try {
    validateEnv();

    const ip = req.ip ?? req.headers.get('x-forwarded-for') ?? 'anon';
    const keyRate = `${ip}:${req.nextUrl.pathname}`;
    const { success } = await rateLimit(keyRate, Number(process.env.RATE_LIMIT_LIMIT || 60), Number(process.env.RATE_LIMIT_WINDOW || 60));
    if (!success) return new NextResponse('Rate limit exceeded', { status: 429, headers: corsHeaders(req) });

    const token = ctx.params?.token;
    if (!token || token.length < 8) {
      return NextResponse.json({ error: 'invalid token' }, { status: 400, headers: corsHeaders(req) });
    }

    const delayMin = Number(process.env.PUBLIC_LOCATION_DELAY_MIN || '5');
    const decimals = Number(process.env.PUBLIC_COORD_DECIMALS || '3');

    const sb = createClient(url, key, { auth: { persistSession: false } });
    // Asumsi tabel/view 'public_tracking' berisi last known location per token
    const { data, error } = await sb
      .from('public_tracking')
      .select('lat, lon, ts, warehouse_id, shipment_id')
      .eq('token', token)
      .order('ts', { ascending: false })
      .limit(1);

    if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders(req) });
    if (!data || data.length === 0) return NextResponse.json({ error: 'not found' }, { status: 404, headers: corsHeaders(req) });

    const row = data[0] as any;
    const now = Date.now();
    const ts = new Date(row.ts).getTime();
    const threshold = now - delayMin * 60 * 1000;

    // Jika data terlalu baru, tandai pending agar tidak menampilkan lokasi real-time
    if (ts > threshold) {
      return NextResponse.json({ pending: true, min_delay: delayMin }, { status: 200, headers: corsHeaders(req) });
    }

    const lat = typeof row.lat === 'number' ? roundCoord(row.lat, decimals) : null;
    const lon = typeof row.lon === 'number' ? roundCoord(row.lon, decimals) : null;

    return NextResponse.json({
      token,
      ts: row.ts,
      warehouse_id: row.warehouse_id ?? null,
      shipment_id: row.shipment_id ?? null,
      lat,
      lon,
      decimals,
      delayed_min: delayMin,
    }, { status: 200, headers: corsHeaders(req) });
  } catch (e:any) {
    return NextResponse.json({ error: e?.message || 'error' }, { status: 500, headers: corsHeaders(req) });
  }
}
