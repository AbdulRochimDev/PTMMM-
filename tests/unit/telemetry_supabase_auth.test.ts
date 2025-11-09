import { describe, it, expect, vi } from 'vitest';
import { POST as TelemetryPOST } from '../../app/api/iot/telemetry/route';

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: () => ({
      insert: async () => ({ error: null })
    })
  })
}));

describe('telemetry supabase auth', () => {
  it('rejects 401 without token', async () => {
    process.env.TELEMETRY_TARGET = 'supabase';
    process.env.SUPABASE_URL = 'https://YOURPROJECT.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE = 'service_role_placeholder_1234567890';
    process.env.IOT_INGEST_TOKEN = 'long_random_token_1234567890123456';

    const req = new Request('http://localhost/api/iot/telemetry', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat: -6.2, lng: 106.8, driver_id: 'driver01', vehicle_id: 'VEH-01' })
    });
    const res: Response = await TelemetryPOST(req as any);
    expect(res.status).toBe(401);
  });

  it('accepts 200 with token', async () => {
    process.env.TELEMETRY_TARGET = 'supabase';
    process.env.SUPABASE_URL = 'https://YOURPROJECT.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE = 'service_role_placeholder_1234567890';
    process.env.IOT_INGEST_TOKEN = 'long_random_token_1234567890123456';

    const req = new Request('http://localhost/api/iot/telemetry', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer long_random_token_1234567890123456' },
      body: JSON.stringify({ lat: -6.2, lng: 106.8, driver_id: 'driver01', vehicle_id: 'VEH-01' })
    });
    const res: Response = await TelemetryPOST(req as any);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
  });
});