import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    page.runtimeErrors = [];
    page.on('pageerror', error => page.runtimeErrors.push(error.message));
    await page.goto('/#example/datatable');
    await expect(page.locator('#feedback')).toContainText('Preview ready');
});
test.afterEach(async ({ page }) => { expect(page.runtimeErrors).toEqual([]); });

test('data table pages, filters and sorts the player list', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const table = frame.locator('#app data-table');
    const rows = table.locator('.afx-table-row');
    await expect(rows).toHaveCount(10);
    await expect(table.locator('.afx-table-summary')).toHaveText('1–10 of 214');
    await expect(rows.first()).toContainText('Brindel');
    await expect(rows.first()).toContainText('51 ★');

    await table.getByRole('button', { name: 'Next page' }).click();
    await expect(table.locator('.afx-table-summary')).toHaveText('11–20 of 214');
    await expect(table.getByRole('button', { name: 'Page 2', exact: true })).toHaveAttribute('aria-current', 'page');
    await table.getByRole('button', { name: 'Last page' }).click();
    await expect(rows).toHaveCount(4);
    await expect(table.getByRole('button', { name: 'Next page' })).toBeDisabled();

    const filter = table.getByRole('searchbox');
    await filter.fill('priest');
    await expect(table.locator('.afx-table-summary')).toContainText('(filtered from 214)');
    await expect(table.locator('.afx-table-summary')).toContainText('1–10 of');
    for (const text of await rows.allTextContents()) expect(text).toContain('Priest');
    await expect(frame.locator('#app pre')).toContainText('Filter changed: "priest"');

    await table.getByRole('button', { name: 'Level', exact: true }).click();
    await expect(table.getByRole('columnheader', { name: 'Level' })).toHaveAttribute('aria-sort', 'ascending');
    await expect(rows.first()).toContainText('Vastarian');
    await expect(frame.locator('#app pre')).toContainText('Column sort: Level asc');

    await filter.fill('zzz-nobody');
    await expect(table.getByText('No results', { exact: true })).toBeVisible();
    await expect(table.locator('table')).toHaveCount(0);
    await frame.getByLabel('Hide the “No results” callout').check();
    await expect(table.locator('.afx-table-empty')).toHaveCount(0);
    await filter.press('Escape');
    await expect(rows).toHaveCount(10);

    await frame.getByLabel('Rows per page').selectOption('25');
    await expect(rows).toHaveCount(25);
    await page.screenshot({ path: 'artifacts/data-table.png', fullPage: true });
});

test('data table loads row details from the server the first time a row is expanded', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const table = frame.locator('#app data-table');
    let requests = 0;
    page.on('request', request => { if (request.url().includes('/api/players')) requests++; });
    const row = table.locator('tbody').filter({ hasText: "A'wei" });
    await table.getByRole('searchbox').fill("a'wei");
    await expect(table.locator('.afx-table-row')).toHaveCount(1);
    await row.locator('.afx-table-row').click();
    await expect(row.locator('.afx-table-detail')).toContainText('Group members');
    await expect(row.getByRole('button', { name: 'Show details' })).toHaveAttribute('aria-expanded', 'true');
    await expect(frame.locator('#app pre')).toContainText("Row expanded: A'wei has 5 details");
    await page.screenshot({ path: 'artifacts/data-table-details.png', fullPage: true });
    await row.getByRole('button', { name: 'Show details' }).click();
    await expect(row.locator('.afx-table-detail')).toHaveCount(0);
    await row.getByRole('button', { name: 'Show details' }).press('Enter');
    await expect(row.locator('.afx-table-detail')).toContainText('Group members');
    expect(requests).toBe(1);
});

test('data table renders in the dark theme and fits a narrow viewport', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    await frame.locator('#app .afx-table-row').nth(1).click();
    await expect(frame.locator('#app .afx-table-detail')).toContainText('Group members');
    await frame.locator('html').evaluate(html => html.dataset.theme = 'dark');
    await frame.locator('#app .afx-table-row').nth(3).hover();
    await page.locator('#preview').screenshot({ path: 'artifacts/data-table-dark.png' });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(frame.locator('#app .afx-table-row')).toHaveCount(10);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.locator('#preview').screenshot({ path: 'artifacts/data-table-narrow.png' });
});

test('data table pages, sorts and filters through a server source', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const table = frame.locator('#server data-table');
    const rows = table.locator('.afx-table-row');
    await expect(rows).toHaveCount(10);
    await expect(table.locator('.afx-table-summary')).toHaveText('1–10 of 5,000');

    await table.getByRole('button', { name: 'Next page' }).click();
    await expect(table.locator('.afx-table-summary')).toHaveText('11–20 of 5,000');
    await expect(frame.locator('#server pre')).toContainText('page 2');

    await table.getByRole('button', { name: 'Total', exact: true }).click();
    await expect(frame.locator('#server pre')).toContainText('Column sort: Total asc');
    await expect(frame.locator('#server pre')).toContainText('sort Total asc');

    await table.getByRole('searchbox').fill('Returned');
    await expect(table.locator('.afx-table-summary')).toContainText('of 1,250');
    for (const text of await rows.allTextContents()) expect(text).toContain('Returned');
});
