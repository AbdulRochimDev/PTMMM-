// middleware.ts — CSP + Rate Limit untuk endpoint publik
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { rateLimit } from './lib/rateLimit';

export const config = {
  matcher: [
    '/api/public/:path*',
    '/api/map/:path*'
  ],
};

export async function middleware(req: NextRequest) {
  const res = NextResponse.next();

  // CSP dasar
  res.headers.set('Content-Security-Policy',
    "default-src 'self'; img-src 'self' data: https:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'");

  // Rate limit (key gabungan IP + path)
  const ip = req.ip ?? req.headers.get('x-forwarded-for') ?? 'anon';
  const key = `${ip}:${req.nextUrl.pathname}`;
  const { success, remaining, reset } = await rateLimit(key, Number(process.env.RATE_LIMIT_LIMIT || 60), Number(process.env.RATE_LIMIT_WINDOW || 60));

  res.headers.set('X-RateLimit-Remaining', String(remaining));
  res.headers.set('X-RateLimit-Reset', String(reset));

  if (!success) {
    return new NextResponse('Rate limit exceeded', { status: 429, headers: res.headers });
  }
  return res;
}
