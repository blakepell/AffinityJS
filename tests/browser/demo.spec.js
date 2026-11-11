import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    page.errors = [];
    page.on('pageerror', error => page.errors.push(error.message));
    await page.goto('/examples/index.html');
});

test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

test('reordering a keyed list preserves a focused input and its selection', async ({ page }) => {
    await page.evaluate(async () => {
        const { App } = await import('/src/affinity.js');
        class List extends App {
            Items = [{ Id: 1, Name: 'First' }, { Id: 2, Name: 'Second' }];
            Template = '<div x-for="item of Items" x-key="item.Id"><input data-id="{{item.Id}}" x-model="item.Name"></div>';
        }
        const root = document.createElement('section'); root.id = 'focus-test'; document.body.append(root);
        window.focusApp = new List().Mount(root);
    });
    const input = page.locator('#focus-test input[data-id="1"]');
    await input.focus(); await input.evaluate(node => node.setSelectionRange(1, 3));
    await page.evaluate(() => { window.focusApp.Items = [...window.focusApp.Items].reverse(); });
    await expect(input).toBeFocused();
    expect(await input.evaluate(node => [node.selectionStart, node.selectionEnd])).toEqual([1, 3]);
    // On this second reversal the focused node itself must move.
    await page.evaluate(() => { window.focusApp.Items = [...window.focusApp.Items].reverse(); });
    await expect(input).toBeFocused();
    expect(await input.evaluate(node => [node.selectionStart, node.selectionEnd])).toEqual([1, 3]);
    // Exercise the compatibility path even on a browser with moveBefore().
    await page.evaluate(() => { window.focusApp.Element.moveBefore = undefined; });
    for (let index = 0; index < 2; index++) {
        await page.evaluate(() => { window.focusApp.Items = [...window.focusApp.Items].reverse(); });
        await expect(input).toBeFocused();
        expect(await input.evaluate(node => [node.selectionStart, node.selectionEnd])).toEqual([1, 3]);
    }
});

test('the page fits a narrow viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const width = await page.evaluate(() => ({ viewport: innerWidth, content: document.documentElement.scrollWidth }));
    expect(width.content).toBeLessThanOrEqual(width.viewport);
    await page.screenshot({ path: 'artifacts/examples-mobile.png', fullPage: true });
});
