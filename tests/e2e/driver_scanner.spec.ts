import { test, expect } from '@playwright/test';

test.describe('Driver Scanner', () => {
  test('submit dummy scan shows success toast', async ({ page }) => {
    // Mock endpoint to avoid server dependency
    await page.route('**/api/sheets/scan', route => {
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }) });
    });

    await page.goto('/driver/scanner');
    await expect(page.getByText('Driver: Scanner')).toBeVisible();

    // Fill fields
    await page.locator('#scan-value').fill('PICK-ABC12345');
    await page.locator('#order-id').fill('ORD-001');
    await page.locator('#actor').fill('tester');
    await page.locator('#scan-mode').selectOption('PICK');

    // Submit
    await page.getByRole('button', { name: 'Kirim' }).click();

    // Expect toast success
    await expect(page.getByRole('status')).toContainText('Berhasil mengirim scan');
  });
});