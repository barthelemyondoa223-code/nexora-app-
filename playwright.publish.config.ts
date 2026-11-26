import { defineConfig, devices } from '@playwright/test';

// A real, short-lived Clerk session is supplied by the test runner, never by
// a bypass in application code. Keep the session file in the ignored directory.
if (!process.env.E2E_STORAGE_STATE) {
  throw new Error('E2E_STORAGE_STATE doit désigner un fichier de session Clerk connecté (voir docs/publish-browser-tests.md).');
}
if (!process.env.E2E_BASE_URL) {
  throw new Error('E2E_BASE_URL doit désigner l’URL de développement à tester.');
}

export default defineConfig({
  testDir: './tests/browser',
  testMatch: 'publish-image.spec.ts',
  outputDir: './generated-artifacts/publish-browser/results',
  reporter: [['list'], ['html', { outputFolder: './generated-artifacts/publish-browser/report', open: 'never' }]],
  // Each scenario is isolated, but no automatic retries may conceal a regression.
  retries: 0,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL,
    storageState: process.env.E2E_STORAGE_STATE,
    serviceWorkers: 'block',
    screenshot: 'only-on-failure',
    // Traces can contain session cookies; do not record them.
    trace: 'off',
    launchOptions: process.env.E2E_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.E2E_CHROMIUM_EXECUTABLE }
      : {},
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['iPhone SE'], defaultBrowserType: 'chromium' } },
    // A short landscape viewport also catches dialogs with unreachable footers.
    { name: 'phone-landscape', use: { ...devices['iPhone SE landscape'], defaultBrowserType: 'chromium' } },
  ],
});
