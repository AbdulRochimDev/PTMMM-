import { describe, it, expect, vi } from 'vitest';
import { POST as SheetsScanPOST } from '../../app/api/sheets/scan/route';

describe('sheets proxy scan', () => {
  it('forwards to web app and returns ok', async () => {
    process.env.TELEMETRY_TARGET = 'sheets';
    process.env.GS_WEBAPP_URL = 'https://script.google.com/macros/s/XXX/exec';
    process.env.GS_WEBAPP_TOKEN = 'token_example_123456';

    const spy = vi.spyOn(global, 'fetch' as any).mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    const req = new Request('http://localhost/api/sheets/scan', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value: 'PICK-1', warehouse_id: 'WH-1', actor: 'admin01' })
    });
    const res: Response = await SheetsScanPOST(req as any);
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.ok).toBe(true);
    spy.mockRestore();
  });
});