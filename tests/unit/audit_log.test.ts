import { describe, it, expect, vi } from 'vitest';
import { logAudit } from '../../lib/audit';

describe('audit logger', () => {
  it('should log success without throwing', async () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => {});
    await logAudit({ kind: 'scan', status: 'success', path: '/api/test', ip: '127.0.0.1', device_id: 'dev-1', driver_id: 'drv-1', reason: 'ok' });
    expect(info).toHaveBeenCalled();
    info.mockRestore();
  });
  it('should log failure without throwing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await logAudit({ kind: 'ping', status: 'fail', path: '/api/test', ip: '127.0.0.1', device_id: 'dev-1', driver_id: 'drv-1', reason: 'bad' });
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});