import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e',
  reporter: [
    ['html'],
    ['line'],
    ['junit', { outputFile: 'test-results.xml' }]
  ],
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: process.env.BASE_URL || 'http://127.0.0.1:3000',
        permissions: ['geolocation'],
        geolocation: { latitude: -6.201, longitude: 106.816 },
        // trace: 'on-first-retry'
      }
    }
  ]
});
