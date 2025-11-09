// app/api/iot/scan/route.ts
import { NextRequest, NextResponse } from 'next/server';
export const runtime = 'nodejs';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { rateLimit } from '../../../../lib/rateLimit';
import { validateEnv } from '../../../../scripts/validateEnv';
import { logAudit } from '../../../../lib/audit';

const SUPABASE_URL = process.env.SUPABASE_URL!;
const SUPABASE_SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE!;
const IOT_INGEST_TOKEN = process.env.IOT_INGEST_TOKEN!; // Authorization: Bearer <token>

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
    validateEnv();
    const ip = (req.ip ?? req.headers.get('x-forwarded-for') ?? 'anon');

    if (!isAllowedHeaders(req.headers)) {
      logAudit({ kind: 'scan', status: 'fail', ip, path: req.nextUrl.pathname, reason: 'invalid headers' });
      return NextResponse.json({ error: 'Header tidak diizinkan' }, { status: 400, headers: corsHeaders(req) });
    }

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE) {
      return new NextResponse('Server misconfigured', { status: 500, headers: corsHeaders(req) });
    }

    // Wajib Bearer
    const auth = req.headers.get('authorization') || '';
    const bearer = auth.startsWith('Bearer ') ? auth.slice(7) : '';
    if (!bearer || bearer !== IOT_INGEST_TOKEN) {
      logAudit({ kind: 'scan', status: 'fail', ip, path: req.nextUrl.pathname, reason: 'unauthorized' });
      return new NextResponse('Unauthorized', { status: 401, headers: corsHeaders(req) });
    }

    const json = await req.json().catch(() => ({}));
    const parsed = ScanSchema.safeParse(json);
    if (!parsed.success) {
      logAudit({ kind: 'scan', status: 'fail', ip, path: req.nextUrl.pathname, reason: 'invalid body' });
      return NextResponse.json({ error: 'invalid body', details: parsed.error.flatten() }, { status: 400, headers: corsHeaders(req) });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE, { auth: { persistSession: false } });
    const payload = {
      device_id: (req.headers.get('x-device-id') || 'HP-DRIVER'),
      value: parsed.data.value,
      order_id: parsed.data.order_id || null,
      warehouse_id: parsed.data.warehouse_id,
      actor: parsed.data.actor,
      ts: parsed.data.ts || new Date().toISOString()
    };

    // Rate limit per-device (x-device-id)
    {
      const dLimit = Number(process.env.RATE_LIMIT_LIMIT || process.env.RATE_LIMIT_MAX || 60);
      const dWindow = Number(process.env.RATE_LIMIT_WINDOW || process.env.RATE_LIMIT_WINDOW_S || 60);
      const dKey = `device:${payload.device_id}:${req.nextUrl.pathname}`;
      const rl = await rateLimit(dKey, dLimit, dWindow);
      if (!rl.success) return new NextResponse('Device rate limit exceeded', { status: 429, headers: corsHeaders(req) });
    }

    const { error } = await supabase.from('scan_event').insert(payload);
    if (error) return NextResponse.json({ error: error.message }, { status: 500, headers: corsHeaders(req) });
    logAudit({ kind: 'scan', status: 'success', ip, path: req.nextUrl.pathname, device_id: String(payload.device_id), reason: null });
    return NextResponse.json({ ok: true }, { status: 200, headers: corsHeaders(req) });
  } catch (e: any) {
    console.warn('[iot/scan] error:', e?.message || e);
    logAudit({ kind: 'scan', status: 'fail', ip: (req.ip ?? req.headers.get('x-forwarded-for') ?? 'anon'), path: req.nextUrl.pathname, reason: e?.message || 'error' });
    return NextResponse.json({ error: e?.message || 'error' }, { status: 500, headers: corsHeaders(req) });
  }
}