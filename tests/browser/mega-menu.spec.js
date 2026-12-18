import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    page.runtimeErrors = [];
    page.on('pageerror', error => page.runtimeErrors.push(error.message));
    await page.goto('/#example/megamenu');
    await expect(page.locator('#feedback')).toContainText('Preview ready');
});
test.afterEach(async ({ page }) => expect(page.runtimeErrors).toEqual([]));

const menu = (frame, label) => frame.locator(`mega-menu:has(> nav[aria-label="${label}"])`);
const top = (frame, label, text) => menu(frame, label).locator('.afx-mega-top', { hasText: text });
const box = locator => locator.evaluate(element => { const { left, top, right, bottom, width } = element.getBoundingClientRect(); return { left, top, right, bottom, width }; });

test('the active area is underlined in the accent, a panel opens under the bar in columns, and choosing a link moves the underline', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const dashboards = top(frame, 'Admin', 'Dashboards');
    const iface = top(frame, 'Admin', 'Interface');
    // The page's blue button styles do not leak onto the items.
    await expect(iface).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(dashboards).toHaveCSS('border-bottom-color', 'rgb(6, 111, 209)');
    await expect(iface).toHaveCSS('border-bottom-color', 'rgba(0, 0, 0, 0)');

    await iface.click();
    const panel = frame.locator('.afx-mega-panel-open');
    await expect(panel).toBeVisible();
    await expect(panel.locator('.afx-mega-content')).toHaveCSS('column-count', '3');
    // Under the bar and inside the frame, though the Interface panel is wider than the item.
    const bar = await box(menu(frame, 'Admin').locator('.afx-mega-bar'));
    const opened = await box(panel);
    expect(Math.abs(opened.top - bar.bottom)).toBeLessThan(2);
    expect(opened.left).toBeGreaterThanOrEqual(0);
    expect(opened.right).toBeLessThanOrEqual(await frame.locator('body').evaluate(() => innerWidth));
    await expect(panel.locator('.afx-mega-group[aria-label=Authentication]')).toContainText('Sign in with cover');

    await panel.locator('.afx-mega-link', { hasText: 'Accordion' }).click();
    await expect(panel).toHaveCount(0);
    await expect(frame.locator('.mega-page h2')).toHaveText('Accordion');
    await expect(iface).toHaveCSS('border-bottom-color', 'rgb(6, 111, 209)');
    await expect(dashboards).toHaveCSS('border-bottom-color', 'rgba(0, 0, 0, 0)');
    await iface.click();
    await expect(frame.locator('.afx-mega-panel-open a[aria-current=page]')).toHaveText('Accordion');
    // A click outside closes it.
    await frame.locator('h3').first().click();
    await expect(frame.locator('.afx-mega-panel-open')).toHaveCount(0);
});

test('a smaller menu for a viewer drops whole areas, and the columns setting reflows the panel', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const items = menu(frame, 'Admin').locator('.afx-mega-item');
    await expect(items).toHaveCount(8);
    await frame.locator('select').first().selectOption('Viewer');
    await expect(items).toHaveCount(4);
    await expect(menu(frame, 'Admin').locator('.afx-mega-label')).toHaveText(['Dashboards', 'Interface', 'Extra', 'Help']);
    await frame.locator('select').nth(1).selectOption('1');
    await top(frame, 'Admin', 'Interface').click();
    await expect(frame.locator('.afx-mega-panel-open .afx-mega-content')).toHaveCSS('column-count', '1');
    await page.keyboard.press('Escape');
    await expect(frame.locator('.afx-mega-panel-open')).toHaveCount(0);
});

test('a narrow bar shows icons only, then collapses behind a menu button with panels opening in place', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const nav = menu(frame, 'Admin').locator('nav');
    await frame.locator('select').nth(2).selectOption('480px');
    await expect(nav).toHaveClass(/afx-mega-icons/);
    await expect(top(frame, 'Admin', 'Forms')).toHaveAttribute('title', 'Forms');
    await frame.locator('select').nth(2).selectOption('320px');
    await expect(nav).toHaveClass(/afx-mega-collapsed/);
    const toggle = menu(frame, 'Admin').locator('.afx-mega-toggle');
    await expect(top(frame, 'Admin', 'Forms')).toBeHidden();
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await top(frame, 'Admin', 'Forms').click();
    const link = frame.locator('.afx-mega-panel-open .afx-mega-link', { hasText: 'Combobox' });
    await expect(link).toBeVisible();
    await link.click();
    await expect(frame.locator('.mega-page h2')).toHaveText('Combobox');
    await expect(top(frame, 'Admin', 'Forms')).toBeHidden();
    await frame.locator('select').nth(2).selectOption('100%');
    await expect(nav).not.toHaveClass(/afx-mega-collapsed/);
});

test('the markup menu follows the current page by link or by area prefix, and the keyboard moves through it', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const guide = top(frame, 'Docs', 'Guide');
    const components = top(frame, 'Docs', 'Components');
    await expect(guide).toHaveCSS('border-bottom-color', 'rgb(22, 163, 74)');
    await frame.locator('button', { hasText: '/blog/2026/12/mega-menus' }).click();
    await expect(top(frame, 'Docs', 'Blog')).toHaveAttribute('aria-current', 'page');
    await expect(guide).toHaveCSS('border-bottom-color', 'rgba(0, 0, 0, 0)');
    await frame.locator('button', { hasText: '/guide/advanced/caching' }).click();
    await expect(guide).toHaveCSS('border-bottom-color', 'rgb(22, 163, 74)');

    await guide.focus();
    await page.keyboard.press('ArrowDown');
    await expect(frame.locator('.afx-mega-panel-open .afx-mega-link').first()).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(frame.locator('.afx-mega-panel-open .afx-mega-link', { hasText: 'Your first app' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(guide).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(components).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(components).toHaveAttribute('aria-expanded', 'true');
    await frame.locator('.afx-mega-panel-open .afx-mega-link', { hasText: 'Mega menu' }).click();
    await expect(frame.locator('.result')).toContainText('Docs: /components/mega-menu');
    await expect(components).toHaveCSS('border-bottom-color', 'rgb(22, 163, 74)');
});
