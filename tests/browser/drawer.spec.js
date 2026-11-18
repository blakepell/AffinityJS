import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    page.runtimeErrors = [];
    page.on('pageerror', error => page.runtimeErrors.push(error.message));
    await page.goto('/#example/drawer');
    await expect(page.locator('#feedback')).toContainText('Preview ready');
});
test.afterEach(async ({ page }) => expect(page.runtimeErrors).toEqual([]));

const box = locator => locator.evaluate(element => {
    const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
    return { left, top, right, bottom, width, height, view: { width: innerWidth, height: innerHeight } };
});
// Click the dimmed page to the left of a drawer made 200px wide. Mouse coordinates belong to the studio page, so offset by the preview frame.
async function clickBackdrop(page, dialog) {
    await dialog.evaluate(element => element.parentElement.style.setProperty('--afx-drawer-size', '200px'));
    const frame = await page.locator('#preview').boundingBox();
    await page.mouse.click(frame.x + 20, frame.y + 120);
}
const settled = locator => locator.evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));

test('opens from each edge, animating in and out, and restores focus to the trigger', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const dialog = frame.locator('drawer-panel').first().locator('dialog');
    await expect(dialog).toBeHidden();

    await frame.getByRole('button', { name: 'Open drawer' }).click();
    await expect(dialog).toBeVisible();
    // It slides in: an animation is running right after it opens.
    expect(await dialog.evaluate(element => element.getAnimations().length)).toBeGreaterThan(0);
    await expect(frame.locator('.result')).toContainText('Last event: Showing');
    await settled(dialog);
    await expect(frame.locator('.result')).toContainText('Last event: Shown');
    let rect = await box(dialog);
    expect(rect.right).toBe(rect.view.width);
    expect(rect.width).toBe(25 * await frame.locator('html').evaluate(html => parseFloat(getComputedStyle(html).fontSize))); // 25rem
    expect(rect.height).toBe(rect.view.height);
    const style = await dialog.evaluate(element => { const css = getComputedStyle(element); return { background: css.backgroundColor, shadow: css.boxShadow !== 'none' }; });
    expect(style).toMatchObject({ background: 'rgb(255, 255, 255)', shadow: true });
    // The backdrop is modal: the page behind cannot take focus or scroll.
    expect(await frame.locator('html').evaluate(html => html.classList.contains('afx-scroll-lock'))).toBe(true);

    await dialog.getByRole('button', { name: 'Close', exact: true }).first().click();
    await expect(frame.locator('.result')).toContainText('Last event: Hidden');
    await expect(dialog).toBeHidden();
    expect(await frame.locator('html').evaluate(html => html.classList.contains('afx-scroll-lock'))).toBe(false);
    await expect(frame.getByRole('button', { name: 'Open drawer' })).toBeFocused();

    for (const [name, check] of [
        ['From the start', r => expect(r.left).toBe(0)],
        ['From the top', r => { expect(r.top).toBe(0); expect(r.width).toBe(r.view.width); expect(r.height).toBe(350); }],
        ['From the bottom', r => { expect(r.bottom).toBe(r.view.height); expect(r.width).toBe(r.view.width); }],
        ['From the end', r => expect(r.right).toBe(r.view.width)]
    ]) {
        await frame.getByRole('button', { name }).click();
        await expect(dialog).toBeVisible();
        await settled(dialog);
        check(await box(dialog));
        await page.keyboard.press('Escape');
        await expect(dialog).toBeHidden();
    }
});

test('Escape closes it, the page shows the reason, and a click on the backdrop pulses instead of closing', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const dialog = frame.locator('drawer-panel').first().locator('dialog');
    await frame.getByRole('button', { name: 'Open drawer' }).click();
    await settled(dialog);
        await clickBackdrop(page, dialog);
    await expect(dialog).toHaveClass(/afx-drawer-pulse/);
    await settled(dialog);
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(frame.locator('.result')).toContainText('Last event: Hidden');
    await expect(dialog).toBeHidden();
});

test('light-dismiss closes on a backdrop click but not on a click inside the drawer', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const dialog = frame.locator('drawer-panel[label="Light dismiss"] dialog');
    await frame.getByRole('button', { name: 'Light dismiss' }).click();
    await settled(dialog);
    await dialog.locator('p').click();
    await expect(dialog).toBeVisible();
    await clickBackdrop(page, dialog);
    await expect(dialog).toBeHidden();
});

test('focus: autofocus takes it, Tab stays inside, and the page behind is inert', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    await frame.getByRole('button', { name: 'Open drawer' }).click();
    await expect(frame.getByRole('button', { name: 'Understood' })).toBeFocused();
    const inside = () => frame.locator('drawer-panel').first().locator('dialog').evaluate(dialog => dialog.contains(dialog.ownerDocument.activeElement));
    await page.keyboard.press('Shift+Tab');
    expect(await inside()).toBe(true);
    await page.keyboard.press('Tab');
    expect(await inside()).toBe(true);
    await page.keyboard.press('Escape');

    // An autofocus on a component's tag focuses the input inside it.
    await frame.getByRole('button', { name: 'Protect unsaved work' }).click();
    await expect(frame.getByLabel('Display name')).toBeFocused();
});

test('a Hiding handler can keep the drawer open until the work is saved', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const dialog = frame.locator('drawer-panel[label="Edit profile"] dialog');
    await frame.getByRole('button', { name: 'Protect unsaved work' }).click();
    await settled(dialog);
    await frame.getByLabel('Display name').fill('Grace Hopper');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveClass(/afx-drawer-pulse/);
    await settled(dialog);
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Save' }).click();
    await expect(dialog).toBeHidden();
});

test('header-actions and label slots, a scrolling body with a fixed footer, and a custom size', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const actions = frame.locator('drawer-panel[label="Header actions"] dialog');
    await frame.getByRole('button', { name: 'Header actions' }).click();
    await expect(actions.locator('.afx-drawer-title h3')).toContainText('A custom title');
    await actions.getByRole('button', { name: 'Star' }).click();
    await expect(actions.getByRole('button', { name: 'Star' })).toHaveText('★');
    await page.keyboard.press('Escape');

    const long = frame.locator('drawer-panel[label="Scrolling content"] dialog');
    await frame.getByRole('button', { name: 'Scrolling content' }).click();
    await settled(long);
    const footer = long.locator('.afx-drawer-footer');
    const before = await box(footer);
    await long.locator('.afx-drawer-body').evaluate(body => { body.scrollTop = body.scrollHeight; });
    expect(await long.locator('.afx-drawer-body').evaluate(body => body.scrollTop)).toBeGreaterThan(0);
    expect((await box(footer)).top).toBe(before.top);
    await page.keyboard.press('Escape');

    const wide = frame.locator('drawer-panel[label="Custom size"] dialog');
    await frame.getByRole('button', { name: 'Custom size' }).click();
    await settled(wide);
    const rect = await box(wide);
    expect(rect.width).toBe(rect.view.width / 2);
});

test('without a header there is no close button, and Escape still closes it', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const dialog = frame.locator('drawer-panel[label="Without a header"] dialog');
    await frame.getByRole('button', { name: 'Without header' }).click();
    await settled(dialog);
    await expect(dialog.locator('.afx-drawer-close')).toHaveCount(0);
    await expect(dialog).toHaveAttribute('aria-label', 'Without a header');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
});

test('nested drawers close one at a time, and data-drawer opens a drawer by id', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const outer = frame.locator('drawer-panel[label="Outer drawer"] > dialog');
    const inner = frame.locator('drawer-panel[label="Inner drawer"] > dialog');
    await frame.getByRole('button', { name: 'Nested drawers' }).click();
    await settled(outer);
    await outer.getByRole('button', { name: 'Open inner drawer' }).click();
    await expect(inner).toBeVisible();
    await settled(inner);
    await page.keyboard.press('Escape');
    await expect(inner).toBeHidden();
    await expect(outer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(outer).toBeHidden();

    await frame.getByRole('button', { name: 'By attribute' }).click();
    await expect(frame.locator('#by-attribute dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(frame.locator('#by-attribute dialog')).toBeHidden();
});

test('reduced motion opens and closes without animating', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const frame = page.frameLocator('#preview');
    const dialog = frame.locator('drawer-panel').first().locator('dialog');
    await frame.getByRole('button', { name: 'Open drawer' }).click();
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate(element => element.getAnimations().length)).toBe(0);
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
});

test('in the studio the drawer covers the full height of the window, and the preview returns when it closes', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const preview = page.locator('#preview');
    const dialog = frame.locator('drawer-panel').first().locator('dialog');
    const before = await preview.boundingBox();
    await frame.getByRole('button', { name: 'Open drawer' }).click();
    await settled(dialog);
    const size = page.viewportSize();
    expect(await preview.boundingBox()).toMatchObject({ x: 0, y: 0, width: size.width, height: size.height });
    expect(await box(dialog)).toMatchObject({ top: 0, bottom: size.height });
    await page.screenshot({ path: 'test-results/drawer-fullheight.png' });
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(preview).not.toHaveClass(/preview-overlay/);
    expect((await preview.boundingBox()).height).toBe(before.height);
});
