import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60000,
  expect: { timeout: 10000 },
  workers: 1,
  forbidOnly: true,
  retries: 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://localhost:4200',
    screenshot: 'only-on-failure',
    trace: 'off',
    video: 'off',
    reducedMotion: 'reduce',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env['OC_CHROME'] ? { channel: 'chrome' } : {}),
      },
    },
    ...(['firefox', 'webkit'] as const).map((browserName) => ({
      name: browserName,
      grep: /@smoke/,
      use: { browserName },
    })),
  ],
  webServer: {
    command: 'npm run build:preview && npm run preview',
    url: 'http://localhost:4200',
    timeout: 200000,
    reuseExistingServer: !process.env['CI'],
  },
});
