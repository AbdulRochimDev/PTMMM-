import { describe, it, expect } from 'vitest';
import { rateLimit } from '../../lib/rateLimit';

describe('rateLimit (memory fallback)', () => {
  it('should allow within limit and block after exceeded', async () => {
    const key = 'test:unit:ratelimit';
    const limit = 2;
    const windowSec = 60;
    const r1 = await rateLimit(key, limit, windowSec);
    const r2 = await rateLimit(key, limit, windowSec);
    const r3 = await rateLimit(key, limit, windowSec);
    expect(r1.success).toBe(true);
    expect(r2.success).toBe(true);
    expect(r3.success).toBe(false);
    expect(r3.remaining).toBe(0);
  });
});