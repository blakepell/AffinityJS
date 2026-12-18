import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    page.runtimeErrors = [];
    page.on('pageerror', error => page.runtimeErrors.push(error.message));
    await page.goto('/#example/tabcontrol');
    await expect(page.locator('#feedback')).toContainText('Preview ready');
});
test.afterEach(async ({ page }) => expect(page.runtimeErrors).toEqual([]));

const control = (frame, label) => frame.locator(`tab-control:has(> .afx-tabs > .afx-tabs-bar > [aria-label="${label}"])`);
const box = locator => locator.evaluate(element => { const { left, top, right, bottom } = element.getBoundingClientRect(); return { left, top, right, bottom }; });

test('draws tabs like the studio: muted, the selected one in its accent with an underline, and the end slot on the same line at the right', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const build = control(frame, 'Build output');
    const output = build.locator('.afx-tab', { hasText: 'Output' });
    const warnings = build.locator('.afx-tab', { hasText: 'Warnings' });
    // The page's blue button styles do not leak onto the tabs.
    await expect(output).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(output).toHaveCSS('color', 'rgb(22, 163, 74)');
    await expect(output).toHaveCSS('border-bottom-color', 'rgb(22, 163, 74)');
    await expect(warnings).toHaveCSS('border-bottom-color', 'rgba(0, 0, 0, 0)');
    await warnings.click();
    await expect(warnings).toHaveCSS('color', 'rgb(217, 119, 6)');
    await expect(build.locator('.afx-tab-panel:visible')).toContainText('Three warnings');

    const query = control(frame, 'Query');
    const bar = await box(query.locator('.afx-tabs-bar'));
    const end = await box(query.locator('.afx-tabs-end'));
    const tab = await box(query.locator('.afx-tab').first());
    expect(Math.abs((end.top + end.bottom) / 2 - (tab.top + tab.bottom) / 2)).toBeLessThan(2);
    expect(bar.right - end.right).toBeLessThan(2);
});

test('the split button runs from its button or its menu, and the arrow keys move between tabs', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const query = control(frame, 'Query');
    await query.locator('.afx-tabs-split .afx-menu-button').click();
    await frame.locator('.afx-menu-item', { hasText: 'Explain plan' }).click();
    await expect(query.locator('.afx-tab[aria-selected=true]')).toHaveText('Results');
    await expect(query.locator('.afx-tabs-end')).toContainText('Explain plan:');
    await query.locator('.afx-tab[aria-selected=true]').press('ArrowRight');
    await expect(query.locator('.afx-tab', { hasText: 'History' })).toBeFocused();
    await expect(query.locator('.afx-tab-panel:visible')).toContainText('Explain plan');
    await page.keyboard.press('Home');
    await expect(query.locator('.afx-tab', { hasText: 'Query' })).toHaveAttribute('aria-selected', 'true');
});

test('new tabs are added, selected and renamed, and closing one selects its neighbour', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const docs = control(frame, 'Documents');
    await docs.locator('.afx-tabs-action', { hasText: 'New tab' }).click();
    await expect(docs.locator('.afx-tab')).toHaveText(['Welcome', 'Notes', 'Untitled 2']);
    await expect(docs.locator('.afx-tab', { hasText: 'Untitled 2' })).toHaveAttribute('aria-selected', 'true');
    await expect(frame.locator('.result')).toContainText('Document: doc-2');
    await docs.locator('.afx-tab-panel:visible input').fill('Plan');
    await expect(docs.locator('.afx-tab').nth(2)).toHaveText('Plan');
    await docs.locator('.afx-tab-panel:visible button', { hasText: 'Close this tab' }).click();
    await expect(docs.locator('.afx-tab')).toHaveText(['Welcome', 'Notes']);
    await expect(docs.locator('.afx-tab', { hasText: 'Notes' })).toHaveAttribute('aria-selected', 'true');
    await expect(docs.locator('.afx-tabs-end')).toContainText('1 open');

    // Enough tabs to overflow the strip: the newest, selected one is scrolled into sight.
    for (let i = 0; i < 6; i++) await docs.locator('.afx-tabs-action', { hasText: 'New tab' }).click();
    const list = docs.locator('.afx-tabs-list');
    expect(await list.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true);
    const selected = docs.locator('.afx-tab[aria-selected=true]');
    await expect(selected).toHaveText('Untitled 7');
    await expect.poll(async () => { const [outer, inner] = [await box(list), await box(selected)]; return inner.right <= outer.right + 1 && inner.left >= outer.left - 1; }).toBe(true);
});
