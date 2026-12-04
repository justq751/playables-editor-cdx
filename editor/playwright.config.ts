import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  timeout: 30000,
  use: { channel: 'msedge', viewport: { width: 1440, height: 1000 }, launchOptions: { args: ['--autoplay-policy=no-user-gesture-required'] }, trace: 'retain-on-failure' },
});
