import { defineConfig, devices } from '@playwright/test';

const DEMO_PORT = 5180;
const MOCK_PORT = 5182;
/** Fake Supabase API answered by e2e/*.mock.spec.ts with page.route(). Nothing listens here. */
export const MOCK_SUPABASE_URL = 'http://127.0.0.1:54399';

const noKeys = {
  VITE_SUPABASE_URL: '',
  VITE_SUPABASE_PUBLISHABLE_KEY: '',
  VITE_SUPABASE_ANON_KEY: '',
  VITE_STRIPE_PUBLISHABLE_KEY: '',
};

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    locale: 'en-GB',
    trace: 'on-first-retry',
  },
  projects: [
    // Demo mode: no Supabase, catalogue from src/lib/demo-data.ts.
    {
      name: 'desktop',
      testIgnore: /\.mock\.spec\.ts$/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, baseURL: `http://localhost:${DEMO_PORT}` },
    },
    {
      name: 'mobile',
      testIgnore: /\.mock\.spec\.ts$/,
      use: { ...devices['Pixel 7'], baseURL: `http://localhost:${DEMO_PORT}` },
    },
    // Supabase configured, its HTTP API mocked per test: exercises the real supabase-js calls.
    {
      name: 'supabase-mock',
      testMatch: /\.mock\.spec\.ts$/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, baseURL: `http://localhost:${MOCK_PORT}` },
    },
  ],
  webServer: [
    {
      command: `npx vite --port ${DEMO_PORT} --strictPort`,
      url: `http://localhost:${DEMO_PORT}`,
      reuseExistingServer: !process.env.CI,
      env: noKeys,
    },
    {
      command: `npx vite --port ${MOCK_PORT} --strictPort`,
      url: `http://localhost:${MOCK_PORT}`,
      reuseExistingServer: !process.env.CI,
      env: { ...noKeys, VITE_SUPABASE_URL: MOCK_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_e2e' },
    },
  ],
});
