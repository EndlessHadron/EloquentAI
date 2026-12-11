import { defineConfig } from '@playwright/test'
import { CLONE_URL, LOCAL_CLONE_URL } from './tests/parity/site'

/**
 * The parity suite drives the reference site and this clone through the same steps and
 * compares what they show. Run it with `npm run test:parity`, which builds the clone first.
 * The suite then serves that build, or uses a preview that is already running.
 * Set CLONE_URL to check a deployed copy instead.
 */
export default defineConfig({
  testDir: 'tests/parity',
  fullyParallel: true,
  retries: 1,
  timeout: 60_000,
  reporter: [['list']],
  use: {
    viewport: { width: 1280, height: 720 },
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    {
      // Safari's engine at Retina density, for the pixel comparison only.
      name: 'webkit-retina',
      testMatch: /visual\.spec\.ts/,
      use: { browserName: 'webkit', deviceScaleFactor: 2 },
    },
  ],
  webServer:
    CLONE_URL === LOCAL_CLONE_URL
      ? {
          command: `npm run preview -- --port ${new URL(LOCAL_CLONE_URL).port} --strictPort`,
          url: LOCAL_CLONE_URL,
          reuseExistingServer: true,
        }
      : undefined,
})
