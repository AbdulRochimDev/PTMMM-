// lib/rateLimit.ts
// Optional Upstash Redis-backed rate limiter; fallback ke in-memory (best-effort, per instance)
type LimitResult = { success: boolean; remaining: number; reset: number };

let memoryBuckets = new Map<string, { tokens: number; reset: number }>();

export async function rateLimit(key: string, limit = 60, windowSec = 60): Promise<LimitResult> {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) {
    // Lazy import only if env available
    const { Ratelimit } = await import('@upstash/ratelimit');
    const { Redis } = await import('@upstash/redis');
    const redis = new Redis({ url, token });
    const limiter = new Ratelimit({ redis, limiter: Ratelimit.fixedWindow(limit, `${windowSec} s`) });
    const res = await limiter.limit(key);
    return { success: res.success, remaining: res.remaining, reset: res.reset };
  }

  // In-memory fallback (per instance, tidak shared)
  const now = Math.floor(Date.now() / 1000);
  const b = memoryBuckets.get(key);
  if (!b || b.reset <= now) {
    memoryBuckets.set(key, { tokens: limit - 1, reset: now + windowSec });
    return { success: true, remaining: limit - 1, reset: now + windowSec };
  } else {
    if (b.tokens <= 0) return { success: false, remaining: 0, reset: b.reset };
    b.tokens -= 1;
    return { success: true, remaining: b.tokens, reset: b.reset };
  }
}
