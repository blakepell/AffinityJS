import { defineConfig } from '@playwright/test';
import standalone from './playwright.config.js';

export default defineConfig({
    ...standalone,
    testIgnore: [],
    testMatch: 'razor.spec.js',
    use: { ...standalone.use, baseURL: 'http://127.0.0.1:5180' },
    webServer: {
        command: 'dotnet run --project examples/RazorDemo --no-launch-profile --urls http://127.0.0.1:5180',
        url: 'http://127.0.0.1:5180',
        reuseExistingServer: !process.env.CI,
        timeout: 60000
    }
});
