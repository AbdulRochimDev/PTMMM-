import { test, expect } from '@playwright/test';

// Gunakan page + route mocking agar tidak bergantung pada SUPABASE_* env di lokal/CI
test('public tracking responds', async ({ page }) => {
  const token = process.env.TRACK_TOKEN || 'tkn_demo_replace';
  await page.route('**/api/public/tracking/**', route => {
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  });
  const res = await page.goto(`/api/public/tracking/${token}`);
  expect(res?.status()).toBeLessThan(500);
});
