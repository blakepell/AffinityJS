import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    page.runtimeErrors = [];
    page.on('pageerror', error => page.runtimeErrors.push(error.message));
    await page.goto('/#example/badgelabel');
    await expect(page.locator('#feedback')).toContainText('Preview ready');
});
test.afterEach(async ({ page }) => expect(page.runtimeErrors).toEqual([]));

// The badge's and the text's boxes, relative to the text.
const geometry = label => label.evaluate(element => {
    const text = element.querySelector('.afx-badge-label-text').getBoundingClientRect();
    const badge = element.querySelector('.afx-badge').getBoundingClientRect();
    return { textTop: text.top, textMiddle: (text.top + text.bottom) / 2, textRight: text.right, badgeLeft: badge.left, badgeTop: badge.top, badgeMiddle: (badge.top + badge.bottom) / 2, background: getComputedStyle(element.querySelector('.afx-badge')).backgroundColor };
});

test('the badge sits over the top-right corner by default, or centred to the right', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const live = frame.locator('.result .afx-badge-label');
    await expect(live.locator('.afx-badge')).toHaveText('1,284');

    const raised = await geometry(live);
    expect(raised.badgeLeft).toBeGreaterThanOrEqual(raised.textRight);
    expect(raised.badgeTop).toBeLessThan(raised.textTop);
    expect(Math.abs(raised.badgeMiddle - raised.textTop)).toBeLessThan(4);
    expect(raised.background).toBe('rgb(220, 38, 38)');

    await frame.locator('select').selectOption('right');
    await frame.getByLabel('Badge colour').fill('#2563eb');
    await expect(live).toHaveClass(/afx-badge-right/);
    const centred = await geometry(live);
    expect(centred.badgeLeft).toBeGreaterThan(centred.textRight);
    expect(Math.abs(centred.badgeMiddle - centred.textMiddle)).toBeLessThan(1.5);
    expect(centred.background).toBe('rgb(37, 99, 235)');
});

test('the count buttons format past a thousand and zero hides the badge', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const badge = frame.locator('.result .afx-badge');
    await frame.getByRole('button', { name: '+250' }).click();
    await expect(badge).toHaveText('1,534');
    await frame.getByRole('button', { name: 'Zero', exact: true }).click();
    await expect(badge).toHaveCount(0);
    await frame.getByLabel('Show a zero count').check();
    await expect(badge).toHaveText('0');
});
