import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    page.runtimeErrors = [];
    page.on('pageerror', error => page.runtimeErrors.push(error.message));
    await page.goto('/#example/daterange');
    await expect(page.locator('#feedback')).toContainText('Preview ready');
});
test.afterEach(async ({ page }) => expect(page.runtimeErrors).toEqual([]));

test('both dates edit one value, the halves are square where they meet, and the order is checked', async ({ page }) => {
    const frame = page.frameLocator('#preview'), field = frame.locator('date-range').first();
    // A required range's labels end with an asterisk, so these match on the start of the label.
    const start = field.getByLabel('Credit date range: Start date');
    const end = field.getByLabel('Credit date range: End date');
    await expect(start).toHaveValue('07/01/2026');
    await expect(end).toHaveValue('11/30/2026');
    await expect(field.locator('.afx-range-separator')).toHaveText('to');

    // Rounded on the outside only.
    const radii = selector => field.locator(selector).evaluate(box => {
        const style = getComputedStyle(box);
        return [style.borderTopLeftRadius, style.borderBottomLeftRadius, style.borderTopRightRadius, style.borderBottomRightRadius];
    });
    const [outer] = await radii('.afx-range-start .afx-box');
    expect(outer).not.toBe('0px');
    expect(await radii('.afx-range-start .afx-box')).toEqual([outer, outer, '0px', '0px']);
    expect(await radii('.afx-range-end .afx-box')).toEqual(['0px', '0px', outer, outer]);
    expect(await radii('.afx-range-separator')).toEqual(['0px', '0px', '0px', '0px']);
    // The three parts sit on one line at one height.
    const boxes = await field.locator('.afx-range-start .afx-box, .afx-range-separator, .afx-range-end .afx-box').evaluateAll(parts => parts.map(part => part.getBoundingClientRect()).map(r => [Math.round(r.top), Math.round(r.height)]));
    expect(new Set(boxes.map(String)).size).toBe(1);

    await field.locator('.afx-range-end').getByRole('button', { name: 'Choose date', exact: true }).click();
    await page.locator('#preview').screenshot({ path: 'artifacts/component-date-range-light.png', animations: 'disabled' });
    await field.getByRole('button', { name: 'November 15, 2026', exact: true }).click();
    await expect(end).toHaveValue('11/15/2026');
    await expect(frame.getByRole('status')).toContainText('committed: 2026-07-01 to 2026-11-15');
    await expect(frame.locator('pre')).toContainText('"End": "2026-11-15"');

    await end.fill('06/01/2026');
    await frame.locator('pre').click();
    await expect(field.getByRole('alert')).toHaveText('The end date must be on or after the start date.');
    await start.fill('');
    await frame.getByRole('button', { name: 'Submit form' }).click();
    await expect(field.getByRole('alert')).toHaveText('Start date: This field is required.');
    await start.fill('05/01/2026');
    await expect(field.getByRole('alert')).toHaveCount(0);
    await frame.getByRole('button', { name: 'Submit form' }).click();
    await expect(frame.getByRole('status')).toContainText('StartDate=2026-05-01&EndDate=2026-06-01');
});

test('separate fields, limits, read-only, disabled and the dark theme', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const separate = frame.locator('date-range').nth(2);
    await expect(separate.locator('.afx-range-separator')).toHaveText('through');
    await separate.getByLabel('Separate fields: End date', { exact: true }).fill('02/28/2026');
    await expect(frame.locator('pre')).toContainText('"EndDate": "2026-02-28"');
    const bounded = frame.locator('date-range').nth(1);
    await bounded.getByLabel('Within 2026: End date', { exact: true }).fill('01/15/2027');
    await frame.locator('pre').click(); // Messages appear once focus has left both dates.
    await expect(bounded.getByRole('alert')).toContainText('End date: Enter a date on or before 12/31/2026.');
    await expect(frame.getByLabel('Read-only range: Start date', { exact: true })).toHaveAttribute('readonly', '');
    await expect(frame.getByLabel('Disabled range: End date', { exact: true })).toBeDisabled();
    await frame.getByRole('button', { name: 'Reset from parent' }).click();
    await expect(bounded.getByLabel('Within 2026: End date', { exact: true })).toHaveValue('');
    await frame.locator('html').evaluate(html => html.dataset.theme = 'dark');
    await page.locator('#preview').screenshot({ path: 'artifacts/component-date-range-dark.png' });
});
