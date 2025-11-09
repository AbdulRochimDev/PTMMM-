import { test, expect } from '@playwright/test';

test.describe('Driver GPS', () => {
  test('start and send one ping shows success toast', async ({ page, context }) => {
    // Mock endpoint
    await page.route('**/api/sheets/ping', route => {
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
    });

    // Grant geolocation permission and set position
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: -6.200000, longitude: 106.816666 });

    await page.goto('/driver/gps');
    await expect(page.getByText('Driver: GPS')).toBeVisible();

    // Click start
    await page.getByRole('button', { name: 'Mulai Kirim Lokasi' }).click();

    // Wait for toast
    // Interval default ~10–15 detik dengan jitter; beri timeout lebih panjang agar stabil di CI
    await expect(page.getByRole('status')).toContainText('Ping terkirim', { timeout: 20000 });
  });
});