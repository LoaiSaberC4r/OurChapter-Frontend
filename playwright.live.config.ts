import { defineConfig } from '@playwright/test';
import base from './playwright.config';
export default defineConfig({
  ...base,
  testDir: 'tests/live',
  timeout: 120000,
  reporter: 'list',
  use: { ...base.use, screenshot: 'off', trace: 'off', video: 'off' },
  projects: base.projects?.slice(0, 1),
});
