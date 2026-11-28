import { defineConfig } from '@playwright/test'

// Golf hole calibration check. See tests/calibration/README.md.
const PORT = Number(process.env.CAL_PORT ?? 3101)

export default defineConfig({
  testDir: '.',
  outputDir: './test-results',
  snapshotPathTemplate: '{testDir}/__snapshots__/{arg}{ext}',
  timeout: 90_000,
  workers: 2,
  fullyParallel: true,
  reporter: [['list']],
  expect: {
    toHaveScreenshot: { maxDiffPixelRatio: 0.01, threshold: 0.2, animations: 'disabled', caret: 'hide' },
  },
  use: {
    baseURL: `http://localhost:${PORT}`,
    browserName: 'chromium',
    deviceScaleFactor: 1,
  },
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/football-golf`,
    reuseExistingServer: true,
    timeout: 180_000,
    cwd: '../..',
  },
})
