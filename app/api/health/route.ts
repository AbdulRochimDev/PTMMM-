// app/api/health/route.ts — Health check dengan rate limit & ENV validation
import { NextRequest, NextResponse } from 'next/server';
import { rateLimit } from '../../../lib/rateLimit';
import { validateEnv } from '../../../scripts/validateEnv';

export async function GET(req: NextRequest) {
  try {
    // Validasi ENV (fail-fast jika belum lengkap)
    validateEnv();

    // Rate limit sederhana per IP+path
    const ip = req.ip ?? req.headers.get('x-forwarded-for') ?? 'anon';
    const key = `${ip}:${req.nextUrl.pathname}`;
    const { success, remaining, reset } = await rateLimit(key, Number(process.env.RATE_LIMIT_LIMIT || 60), Number(process.env.RATE_LIMIT_WINDOW || 60));
    if (!success) return new NextResponse('Rate limit exceeded', { status: 429 });

    const body = {
      ok: true,
      ts: new Date().toISOString(),
      commit: process.env.VERCEL_GIT_COMMIT_SHA || null,
    };

    const res = NextResponse.json(body, { status: 200 });
    res.headers.set('X-RateLimit-Remaining', String(remaining));
    res.headers.set('X-RateLimit-Reset', String(reset));
    return res;
  } catch (e:any) {
    return NextResponse.json({ ok: false, error: e?.message || 'error' }, { status: 500 });
  }
}