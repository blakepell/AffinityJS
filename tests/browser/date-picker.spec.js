import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    page.runtimeErrors = [];
    page.on('pageerror', error => page.runtimeErrors.push(error.message));
    await page.goto('/#example/datepicker');
    await expect(page.locator('#feedback')).toContainText('Preview ready');
});
test.afterEach(async ({ page }) => expect(page.runtimeErrors).toEqual([]));

test('calendar pages animate, month/year drill-down selects a date, and clear stays left', async ({ page }) => {
    const frame = page.frameLocator('#preview'), field = frame.locator('date-picker').first();
    const input = frame.getByRole('textbox', { name: 'Date of birth' });
    const clear = field.getByRole('button', { name: 'Clear', exact: true });
    const toggle = field.getByRole('button', { name: 'Choose date', exact: true });
    expect((await clear.boundingBox()).x).toBeLessThan((await toggle.boundingBox()).x);
    await toggle.click();
    const title = field.locator('.afx-calendar-title');
    await expect(title).toHaveText('June 1990');
    await expect(field.locator('.afx-calendar-cell[tabindex="0"]')).toBeFocused();
    // Install an observer before clicking so the animation is inspected while running.
    await field.locator('.afx-calendar-body').evaluate(body => {
        const animate = body.animate.bind(body);
        body.animate = (...args) => { body.dataset.lastMotion = JSON.stringify(args); return animate(...args); };
    });
    await field.getByRole('button', { name: 'Next month', exact: true }).click();
    await expect(title).toHaveText('July 1990');
    await expect(field.locator('.afx-calendar-body')).toHaveAttribute('data-last-motion', /translateX\(24px\)/);
    await field.getByRole('button', { name: 'Previous month', exact: true }).click();
    await expect(title).toHaveText('June 1990');
    await expect(field.locator('.afx-calendar-body')).toHaveAttribute('data-last-motion', /translateX\(-24px\)/);
    await title.click(); await expect(title).toHaveText('1990');
    await title.click(); await expect(title).toHaveText('1990 – 1999');
    await field.getByRole('button', { name: '1995', exact: true }).click();
    await field.getByRole('button', { name: 'February 1995', exact: true }).click();
    await field.getByRole('button', { name: 'February 14, 1995', exact: true }).click();
    await expect(input).toHaveValue('02/14/1995');
    await expect(input).toBeFocused();
    await expect(frame.locator('pre')).toContainText('1995-02-14');
    await expect(frame.getByRole('status')).toContainText('committed: 1995-02-14');
    await toggle.click();
    await page.locator('#preview').screenshot({ path: 'artifacts/component-date-picker-light.png', animations: 'disabled' });
    await input.press('Escape');
    await clear.click(); await expect(input).toHaveValue(''); await expect(input).toBeFocused();
    await expect(clear).toHaveCount(0);
    await input.press('Tab');
    await expect(field.getByRole('alert')).toHaveText('This field is required.');
});

test('typed leap dates, limits, form values, keyboard dismissal and parent updates work', async ({ page }) => {
    const frame = page.frameLocator('#preview'), input = frame.getByRole('textbox', { name: 'Date of birth' });
    const field = frame.locator('date-picker').first();
    await input.fill('02/29/1900'); await input.press('Tab');
    await expect(input).toHaveValue('02/29/1900');
    await expect(field.getByRole('alert')).toHaveText('Enter a valid date (MM/DD/YYYY).');
    await input.fill('02/29/2000'); await input.press('Alt+ArrowDown');
    await expect(field.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(field.getByRole('button', { name: 'March 1, 2000', exact: true })).toBeFocused();
    await page.keyboard.press('Enter'); await expect(input).toHaveValue('03/01/2000');
    await input.press('Alt+ArrowDown'); await page.keyboard.press('PageUp');
    await expect(field.locator('.afx-calendar-title')).toHaveText('February 2000');
    await page.keyboard.press('Escape'); await expect(input).toBeFocused();
    await input.press('Alt+ArrowDown');
    await frame.locator('pre').click(); await expect(field.getByRole('dialog')).toHaveCount(0);
    const appointment = frame.getByLabel('Appointment', { exact: true });
    await appointment.fill('01/01/2027'); await appointment.press('Tab');
    await expect(frame.locator('date-picker').nth(1).getByRole('alert')).toContainText('on or before 12/31/2026');
    await appointment.fill('12/31/2026'); await appointment.press('Alt+ArrowDown');
    await expect(frame.locator('date-picker').nth(1).getByRole('button', { name: 'Next month', exact: true })).toBeDisabled();
    await page.keyboard.press('Escape');
    await frame.getByRole('button', { name: 'Submit form', exact: true }).click();
    await expect(frame.getByRole('status')).toHaveText('Form data: BirthDate=2000-03-01&Appointment=2026-12-31&OptionalDate=');
    await frame.getByRole('button', { name: 'Reset from parent', exact: true }).click();
    await expect(input).toHaveValue('06/15/1990');
    await expect(frame.getByLabel('Read-only date', { exact: true })).toHaveAttribute('readonly', '');
    await expect(frame.getByLabel('Disabled date', { exact: true })).toBeDisabled();
});

test('dark theme and reduced motion preserve calendar interactions and tab-out closes', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const frame = page.frameLocator('#preview'), field = frame.locator('date-picker').first();
    await frame.locator('html').evaluate(html => html.dataset.theme = 'dark');
    await field.getByRole('button', { name: 'Choose date', exact: true }).click();
    await field.getByRole('button', { name: 'Next month', exact: true }).click();
    expect(await field.locator('.afx-calendar-body').evaluate(body => body.getAnimations().length)).toBe(0);
    await page.locator('#preview').screenshot({ path: 'artifacts/component-date-picker-dark.png' });
    await field.locator('.afx-calendar-cell[tabindex="0"]').focus();
    await page.keyboard.press('Tab'); // Today
    await page.keyboard.press('Tab'); // Appointment input
    await expect(field.getByRole('dialog')).toHaveCount(0);
});
