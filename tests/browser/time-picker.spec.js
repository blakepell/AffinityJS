import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    page.runtimeErrors = [];
    page.on('pageerror', error => page.runtimeErrors.push(error.message));
    await page.goto('/#example/timepicker');
    await expect(page.locator('#feedback')).toContainText('Preview ready');
});
test.afterEach(async ({ page }) => expect(page.runtimeErrors).toEqual([]));

test('presets, keyboard selection, custom text, validation and form posts work', async ({ page }) => {
    const frame = page.frameLocator('#preview'), field = frame.locator('time-picker').first();
    const input = field.getByRole('combobox');
    await field.getByRole('button', { name: 'Choose time', exact: true }).click();
    await expect(field.getByRole('option')).toHaveCount(48);
    await expect(input).toBeFocused();
    await expect(field.getByRole('listbox')).toBeVisible();
    await input.press('ArrowDown'); await input.press('Enter');
    await expect(input).toHaveValue('9:30 AM');
    await expect(field.getByRole('listbox')).toHaveCount(0);
    await input.fill('9:17 AM'); await input.press('Tab');
    await expect(field.getByRole('alert')).toHaveText('Choose a time from the list.');
    await input.fill('9:30 AM'); await input.press('Tab');
    const quarter = frame.locator('time-picker').nth(1);
    await quarter.getByRole('combobox').press('Alt+ArrowDown');
    await expect(quarter.getByRole('option')).toHaveCount(96);
    await quarter.getByRole('option', { name: '2:45 PM', exact: true }).click();
    await expect(quarter.getByRole('combobox')).toHaveValue('2:45 PM');
    const flexible = frame.getByRole('combobox', { name: 'Any time, with suggestions' });
    await flexible.fill('23:59'); await flexible.press('Tab');
    await expect(flexible).toHaveValue('11:59 PM');
    await frame.getByRole('button', { name: 'Submit form', exact: true }).click();
    await expect(frame.getByRole('status')).toHaveText('Form data: HalfHour=09%3A30&QuarterHour=14%3A45&Flexible=23%3A59&Special=09%3A40&Appointment=10%3A00');
    await frame.getByRole('button', { name: 'Reset from parent', exact: true }).click();
    await expect(input).toHaveValue('9:00 AM');
});

test('playground properties change behavior and popup shares calendar motion', async ({ page }) => {
    const frame = page.frameLocator('#preview'), field = frame.locator('time-picker').last(), input = field.getByRole('combobox');
    await frame.getByRole('combobox', { name: 'Preset interval', exact: true }).selectOption('15');
    await frame.getByRole('combobox', { name: 'Display format', exact: true }).selectOption('24h');
    await frame.getByLabel('Limit to 09:00–17:00', { exact: true }).check();
    await input.press('Alt+ArrowDown');
    await expect(field.getByRole('option')).toHaveCount(33);
    await expect(field.getByRole('option').first()).toHaveText('09:00');
    await expect(field.getByRole('option').last()).toHaveText('17:00');
    expect(await field.locator('.afx-popup').evaluate(node => getComputedStyle(node).animationName)).toBe('afx-pop');
    await input.press('End'); await input.press('Enter'); await expect(input).toHaveValue('17:00');
    await expect(frame.getByRole('status')).toContainText('committed: 17:00');
    await frame.getByLabel('Allow custom times', { exact: true }).uncheck();
    await input.fill('09:17'); await input.press('Tab');
    await expect(field.getByRole('alert')).toHaveText('Choose a time from the list.');
    await frame.getByLabel('Allow custom times', { exact: true }).check();
    await expect(field.getByRole('alert')).toHaveCount(0);
    await frame.getByLabel('Show clear', { exact: true }).uncheck();
    await expect(field.getByRole('button', { name: 'Clear', exact: true })).toHaveCount(0);
    await frame.getByLabel('Read only', { exact: true }).check();
    await expect(input).toHaveAttribute('readonly', '');
    await expect(field.getByRole('button', { name: 'Choose time' })).toBeDisabled();
    await frame.getByLabel('Read only', { exact: true }).uncheck();
    await frame.getByLabel('Enabled', { exact: true }).uncheck(); await expect(input).toBeDisabled();
    await frame.getByLabel('Enabled', { exact: true }).check();
    await input.press('Alt+ArrowDown'); await input.press('Escape'); await expect(input).toBeFocused();
    await input.press('Alt+ArrowDown'); await frame.locator('pre').click();
    await expect(field.getByRole('listbox')).toHaveCount(0);
});

test('light, dark, reduced motion and narrow viewport render correctly', async ({ page }) => {
    const frame = page.frameLocator('#preview'), field = frame.locator('time-picker').first(), input = field.getByRole('combobox');
    await input.press('Alt+ArrowDown');
    await page.locator('#preview').screenshot({ path: 'artifacts/component-time-picker-light.png', animations: 'disabled' });
    await input.press('Escape'); await page.emulateMedia({ reducedMotion: 'reduce' });
    await frame.locator('html').evaluate(html => html.dataset.theme = 'dark');
    await input.press('Alt+ArrowDown');
    expect(await field.locator('.afx-popup').evaluate(node => getComputedStyle(node).animationName)).toBe('none');
    await page.locator('#preview').screenshot({ path: 'artifacts/component-time-picker-dark.png' });
    await input.press('Tab'); await expect(field.getByRole('listbox')).toHaveCount(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await input.press('Alt+ArrowDown');
    const bounds = await field.locator('.afx-popup').boundingBox(), viewport = await page.locator('#preview').boundingBox();
    expect(bounds.x).toBeGreaterThanOrEqual(viewport.x);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.x + viewport.width);
    await page.locator('#preview').screenshot({ path: 'artifacts/component-time-picker-mobile.png' });
});
