import { defineConfig } from '@playwright/test';

export default defineConfig({
    testDir: './tests/browser',
    testIgnore: 'razor.spec.js',
    fullyParallel: false,
    workers: 1,
    reporter: 'list',
    use: {
        baseURL: 'http://127.0.0.1:5173',
        browserName: 'chromium',
        channel: process.env.PW_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined),
        headless: true,
        viewport: { width: 1280, height: 900 },
        trace: 'retain-on-failure'
    },
    webServer: {
        command: 'node scripts/serve.js',
        url: 'http://127.0.0.1:5173',
        reuseExistingServer: !process.env.CI,
        timeout: 30000
    }
});
