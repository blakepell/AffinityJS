import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    page.runtimeErrors = [];
    page.on('pageerror', error => page.runtimeErrors.push(error.message));
    await page.goto('/#example/settingsitem');
    await expect(page.locator('#feedback')).toContainText('Preview ready');
});
test.afterEach(async ({ page }) => expect(page.runtimeErrors).toEqual([]));

const item = (frame, label) => frame.locator('settings-item').filter({ has: frame.locator(`.afx-settings-header .afx-settings-label:text-is("${label}")`) });
const box = locator => locator.evaluate(element => { const { left, top, right, bottom, width, height } = element.getBoundingClientRect(); return { left, top, right, bottom, width, height }; });
const settled = locator => locator.evaluate(element => Promise.all(element.getAnimations({ subtree: true }).map(animation => animation.finished)));

test('lays out icon, text and control in one line, and a missing icon takes no space', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const dark = item(frame, 'Dark mode');
    const icon = await box(dark.locator('.afx-settings-icon'));
    const text = await box(dark.locator('.afx-settings-text'));
    const control = await box(dark.locator('.afx-settings-control'));
    const card = await box(dark.locator('.afx-settings-item'));
    // Padding is .75em of the item's font, plus its 1px border.
    const inset = await dark.locator('.afx-settings-header').evaluate(element => parseFloat(getComputedStyle(element).paddingRight)) + 1;
    expect(icon.width).toBe(24);
    expect(icon.height).toBe(24);
    expect(text.left).toBeGreaterThan(icon.right);
    expect(control.left).toBeGreaterThan(text.right - 1);
    // The control sits against the right padding, centred with the text.
    expect(card.right - control.right).toBeCloseTo(inset, 0);
    expect(Math.abs((control.top + control.bottom) / 2 - (text.top + text.bottom) / 2)).toBeLessThan(2);

    const plain = item(frame, 'No icon, no description');
    await expect(plain.locator('.afx-settings-icon')).toBeHidden();
    await expect(plain.locator('.afx-settings-description')).toBeHidden();
    const plainText = await box(plain.locator('.afx-settings-text'));
    const plainCard = await box(plain.locator('.afx-settings-item'));
    expect(plainText.left - plainCard.left).toBeCloseTo(inset, 0);

    // The image icon is drawn at icon-size, not its natural 96px.
    expect((await box(item(frame, 'Sign-in email').locator('.afx-settings-icon img'))).width).toBe(24);
    // Stacked items are 4px apart.
    const next = await box(item(frame, 'Text size').first().locator('.afx-settings-item'));
    expect(next.top - card.bottom).toBeCloseTo(4, 0);
});

test('the footer shows under a separator and hides when its content hides', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const email = item(frame, 'Sign-in email');
    const footer = email.locator('.afx-settings-footer');
    await expect(footer).toBeVisible();
    expect(await footer.evaluate(element => getComputedStyle(element).borderTopWidth)).toBe('1px');
    await footer.getByRole('link', { name: 'Hide this note' }).click();
    await expect(footer).toBeHidden();
});

test('the switch is named by the setting label', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    await expect(frame.getByRole('checkbox', { name: 'Dark mode' })).toBeVisible();
    await expect(frame.getByRole('combobox', { name: 'Text size' }).first()).toBeVisible();
});

test('the header opens and closes the body with an animation, and the keyboard works too', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const notifications = item(frame, 'Notifications');
    const toggle = notifications.locator('.afx-settings-toggle').first();
    const body = notifications.locator('.afx-settings-body').first();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect((await box(body)).height).toBe(0);
    await expect(frame.getByRole('checkbox', { name: 'Email alerts' })).toBeHidden();

    await notifications.locator('.afx-settings-header .afx-settings-description').first().click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await settled(notifications);
    expect((await box(body)).height).toBeGreaterThan(100);
    await expect(frame.locator('.result')).toContainText('Notifications open: true');
    await expect(frame.locator('.result')).toContainText('Notifications opened');

    // Rows line up with the item's label, past the icon.
    const label = await box(notifications.locator('.afx-settings-header .afx-settings-label').first());
    const rowLabel = await box(frame.locator('settings-row .afx-settings-label', { hasText: 'Email alerts' }));
    expect(rowLabel.left).toBeCloseTo(label.left, 0);

    // A time picker's popup in a row is not clipped by the open body.
    await frame.getByRole('checkbox', { name: 'Quiet hours' }).check();
    const picker = notifications.locator('time-picker');
    await picker.locator('input').click();
    await picker.locator('input').press('Alt+ArrowDown');
    const popup = picker.locator('.afx-popup');
    await expect(popup).toBeVisible();
    expect(await popup.evaluate(element => {
        const rect = element.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.bottom - 6);
        return element.contains(hit);
    })).toBe(true);
    await page.keyboard.press('Escape');

    // Keyboard: the chevron takes focus and Enter closes it.
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(frame.locator('.result')).toContainText('Notifications open: false');
    expect(await notifications.locator('.afx-settings-header').first().evaluate(element => getComputedStyle(element).outlineStyle)).toBe('solid');
    await page.keyboard.press('Space');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
});

test('a field opens it through x-model; collapsed rows cannot take focus', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const notifications = item(frame, 'Notifications');
    expect(await notifications.locator('.afx-settings-body-inner').first().evaluate(element => element.inert)).toBe(true);
    await frame.getByRole('button', { name: 'Toggle notifications from a field' }).click();
    await expect(notifications.locator('.afx-settings-toggle').first()).toHaveAttribute('aria-expanded', 'true');
    expect(await notifications.locator('.afx-settings-body-inner').first().evaluate(element => element.inert)).toBe(false);
});

test('a master switch in the header keeps its click; Expanding can refuse', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const location = item(frame, 'Location services');
    const master = location.locator('.afx-settings-header input.switch');
    await expect(master).toBeChecked();
    await master.click();
    await expect(master).not.toBeChecked();
    await expect(location.locator('.afx-settings-toggle')).toHaveAttribute('aria-expanded', 'false');

    const calendar = item(frame, 'Calendar sync');
    await calendar.locator('.afx-settings-header').click();
    await expect(calendar.locator('.afx-settings-toggle')).toHaveAttribute('aria-expanded', 'false');
    await expect(frame.locator('.result')).toContainText('Calendar sync refused to open');
});

test('the accordion keeps one item open, and a disabled item stays shut', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const camera = item(frame, 'Camera'), microphone = item(frame, 'Microphone'), disabled = item(frame, 'Disabled');
    await camera.locator('.afx-settings-header').click();
    await expect(camera.locator('.afx-settings-toggle')).toHaveAttribute('aria-expanded', 'true');
    await microphone.locator('.afx-settings-header').click();
    await expect(microphone.locator('.afx-settings-toggle')).toHaveAttribute('aria-expanded', 'true');
    await expect(camera.locator('.afx-settings-toggle')).toHaveAttribute('aria-expanded', 'false');

    await disabled.locator('.afx-settings-header').click({ force: true });
    await expect(disabled.locator('.afx-settings-toggle')).toHaveAttribute('aria-expanded', 'false');
    expect(Number(await disabled.locator('.afx-settings-header .afx-settings-text').evaluate(element => getComputedStyle(element).opacity))).toBeLessThan(1);
});

test('in a narrow container the control moves under the label', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const narrow = frame.locator('.narrow settings-item');
    const text = await box(narrow.locator('.afx-settings-text'));
    const control = await box(narrow.locator('.afx-settings-control'));
    expect(control.top).toBeGreaterThanOrEqual(text.bottom);
    expect(control.left).toBeCloseTo(text.left, 0);
});
