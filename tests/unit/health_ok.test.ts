import { describe, it, expect } from 'vitest';
import { GET } from '../../app/api/health/route';

describe('health endpoint', () => {
  it('returns ok true', async () => {
    // minimal env to pass validateEnv in sheets mode
    process.env.TELEMETRY_TARGET = process.env.TELEMETRY_TARGET || 'sheets';
    process.env.GS_WEBAPP_URL = process.env.GS_WEBAPP_URL || 'https://script.google.com/macros/s/XXX/exec';
    process.env.GS_WEBAPP_TOKEN = process.env.GS_WEBAPP_TOKEN || 'token_example_123456';
    const req = new Request('http://localhost/api/health');
    const res: Response = await GET(req as any);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
  });
});