import { test, expect } from '@playwright/test';
import { examples } from '../../examples/catalog.js';

test.beforeEach(async ({ page }) => {
    page.runtimeErrors = [];
    page.on('pageerror', error => page.runtimeErrors.push(error.message));
    await page.goto('/#example/binding');
    await expect(page.locator('#feedback')).toContainText('Preview ready');
});
test.afterEach(async ({ page }) => { expect(page.runtimeErrors).toEqual([]); });

test('preview stays cloaked while its application module loads', async ({ page }) => {
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    await page.route('**/src/affinity.js', async route => {
        await pending;
        await route.continue();
    });
    try {
        await page.locator('#reset').click();
        const preview = page.frameLocator('#preview');
        await expect(preview.locator('#app')).toHaveAttribute('x-cloak', '');
        await expect(preview.locator('#app')).toBeHidden();
        release();
        await expect(preview.locator('#app')).not.toHaveAttribute('x-cloak');
        await expect(preview.locator('#app')).toBeVisible();
        await expect(preview.locator('h2')).toContainText('Hello');
    } finally { release(); }
});

async function choose(page, id) {
    await page.goto('/#example/' + id);
    await expect(page.locator('#feedback')).toContainText('Preview ready');
    return page.frameLocator('#preview');
}

test('every catalog entry loads its actual source and a working preview', async ({ page }) => {
    for (const example of examples) {
        const preview = await choose(page, example.id);
        await expect(page.locator('#example-title')).toHaveText(example.title);
        await expect(preview.locator('body')).not.toBeEmpty();
        await expect(preview.locator('.preview-failure')).toHaveCount(0);
        await expect(page.locator('#highlighted')).toContainText('<');
        await page.getByRole('tab', { name: 'JavaScript', exact: true }).click();
        await expect(page.locator('#highlighted')).toContainText('extends App');
        await expect(page.locator('#source-meta')).toContainText('javascript');
    }
});

test('bindings, source tabs, copy and keyboard tab navigation work', async ({ page, context }) => {
    const preview = page.frameLocator('#preview');
    await preview.getByLabel('Your name').fill('Grace');
    await expect(preview.locator('.result h2')).toHaveText('Hello, Grace!');
    await expect(preview.getByLabel('One-way mirror')).toHaveValue('Grace');
    await page.getByRole('tab', { name: 'HTML', exact: true }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'JavaScript', exact: true })).toBeFocused();
    await expect(page.locator('#highlighted')).toContainText("Name = 'Blake'");
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: 'Copy current source' }).click();
    const source = await page.request.get('/examples/gallery/binding.js');
    // The Windows clipboard stores CRLF line endings.
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    expect(copied.replace(/\r\n/g, '\n')).toBe((await source.text()).replace(/\r\n/g, '\n'));
});

test('edit/run/reset changes the running code, keeps drafts, and shows syntax errors', async ({ page }) => {
    await page.getByRole('tab', { name: 'JavaScript', exact: true }).click();
    await page.getByRole('button', { name: 'Edit source' }).click();
    const editor = page.getByRole('textbox', { name: 'Source editor' });
    const original = await editor.inputValue();
    await editor.fill(original.replace("Name = 'Blake'", "Name = 'Ada'"));
    await editor.press('Control+Enter');
    await expect(page.locator('#feedback')).toContainText('Preview ready');
    await expect(page.frameLocator('#preview').locator('.result h2')).toHaveText('Hello, Ada!');
    await choose(page, 'forms');
    await choose(page, 'binding');
    await expect(page.frameLocator('#preview').locator('.result h2')).toHaveText('Hello, Ada!');
    await page.getByRole('tab', { name: 'JavaScript', exact: true }).click();
    await page.getByRole('button', { name: 'Edit source' }).click();
    await editor.fill('class Broken {');
    await page.getByRole('button', { name: 'Run', exact: false }).click();
    await expect(page.locator('#feedback')).toContainText('Preview error');
    await expect(page.frameLocator('#preview').getByRole('alert')).toBeVisible();
    await page.getByRole('button', { name: 'Reset', exact: false }).click();
    await expect(page.frameLocator('#preview').locator('.result h2')).toHaveText('Hello, Blake!');
    await expect(page.locator('#edit-state')).toHaveText('Original source');
});

test('edited HTML runs and script terminators in JS strings do not break the host', async ({ page }) => {
    await page.getByRole('button', { name: 'Edit source' }).click();
    await page.getByRole('textbox', { name: 'Source editor' }).fill('<section id="app"><h2>{{Greeting}}</h2><p>Custom markup</p></section>');
    await page.getByRole('tab', { name: 'JavaScript', exact: true }).click();
    await page.getByRole('button', { name: 'Edit source' }).click();
    const editor = page.getByRole('textbox', { name: 'Source editor' });
    await editor.fill((await editor.inputValue()) + '\n// </script><p>This stays in a comment</p>');
    await page.getByRole('button', { name: 'Run', exact: false }).click();
    const frame = page.frameLocator('#preview');
    await expect(frame.getByText('Custom markup')).toBeVisible();
    await expect(frame.getByText('This stays in a comment', { exact: true })).toHaveCount(0);
    await expect(page.locator('#feedback')).toContainText('Preview ready');
});

test('keyed example retains state on reorder/replacement and resets it on x-if', async ({ page }) => {
    const frame = await choose(page, 'keyed');
    const ada = frame.locator('[data-person-id="1"]');
    await ada.getByRole('button', { name: 'Ada: 0', exact: true }).click();
    await frame.getByRole('button', { name: 'Reverse order' }).click();
    await expect(ada.getByRole('button', { name: 'Ada: 1', exact: true })).toBeVisible();
    await expect(frame.locator('.person').last()).toHaveAttribute('data-person-id', '1');
    await frame.getByRole('button', { name: 'Replace objects, same IDs' }).click();
    await expect(ada.getByRole('button', { name: 'Ada: 1', exact: true })).toBeVisible();
    await frame.getByRole('button', { name: "Toggle Ada's visibility" }).click();
    await expect(ada).toHaveCount(0);
    await frame.getByRole('button', { name: "Toggle Ada's visibility" }).click();
    await expect(ada.getByRole('button', { name: 'Ada: 0', exact: true })).toBeVisible();
    await expect(page.locator('#key-explainer')).toBeVisible();
});

test('multiselect, native events and lifecycle demos respond to user input', async ({ page }) => {
    let frame = await choose(page, 'multiselect');
    await frame.getByRole('button', { name: 'Choose your team' }).click();
    await frame.getByLabel('Ada Lovelace', { exact: true }).check();
    await expect(frame.locator('pre')).toContainText('Ada Lovelace');
    await page.keyboard.press('Escape');
    await frame.getByRole('button', { name: 'Clear from parent' }).click();
    await expect(frame.locator('multi-select').first().locator('.afx-chip')).toHaveCount(0);
    frame = await choose(page, 'events');
    await frame.getByRole('button', { name: 'Clicked 0 times' }).click();
    await expect(frame.getByRole('button', { name: 'Clicked 1 times' })).toBeVisible();
    await frame.getByRole('button', { name: 'Send custom event' }).click();
    await expect(frame.getByRole('status')).toContainText('Hello from the component');
    frame = await choose(page, 'lifecycle');
    await frame.getByRole('button', { name: 'Throw async error' }).click();
    await expect(frame.getByRole('alert')).toContainText('Async example');
    await frame.getByRole('button', { name: 'Dispose app' }).click();
    await expect(frame.getByRole('status')).toHaveText('Disposed: resources released');
    const ticks = await frame.locator('p').nth(1).textContent();
    await expect.poll(() => frame.locator('p').nth(1).textContent(), { timeout: 1500 }).toBe(ticks);
});

test('search, full reference, deep links and Razor sources are available', async ({ page }) => {
    await page.getByRole('searchbox').fill('x-key');
    await expect(page.locator('#example-nav a')).toHaveCount(1);
    await page.locator('#example-nav a').click();
    await expect(page.locator('#example-title')).toHaveText('Lists & stable keys');
    await page.locator('#feature-reference').click();
    await expect(page.locator('#what-x-key-actually-does')).toBeVisible();
    await expect(page.locator('#documentation')).toContainText('A key does not set a value');
    await expect(page.locator('#documentation table')).not.toHaveCount(0);
    const ids = await page.locator('#documentation [id]').evaluateAll(nodes => nodes.map(node => node.id));
    for (const example of examples) expect(ids).toContain(example.docs);
    await page.getByRole('searchbox').fill('');
    await choose(page, 'razor');
    await page.getByRole('tab', { name: 'Razor', exact: true }).click();
    await expect(page.locator('#highlighted')).toContainText('@page');
    await expect(page.getByRole('button', { name: 'Edit source' })).toBeHidden();
    await page.getByRole('tab', { name: 'Page model', exact: true }).click();
    await expect(page.locator('#highlighted')).toContainText('IndexModel');
});

test('desktop and mobile layouts fit the viewport', async ({ page }) => {
    await page.getByRole('tab', { name: 'JavaScript', exact: true }).click();
    await page.screenshot({ path: 'artifacts/studio-desktop.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.screenshot({ path: 'artifacts/studio-mobile.png', fullPage: true });
    await page.goto('/#docs/what-x-key-actually-does');
    await expect(page.locator('#what-x-key-actually-does')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.locator('#what-x-key-actually-does').scrollIntoViewIfNeeded();
    await page.screenshot({ path: 'artifacts/studio-reference.png' });
});


test('the example filter is a search box: it filters, clears with Escape and the button', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/#example/binding');
    const box = page.getByRole('searchbox', { name: 'Find an example' });
    await expect(box).toHaveAttribute('placeholder', 'Find an example…');
    const all = await page.locator('#example-nav a').count();
    await box.fill('masked');
    await expect(page.locator('#example-nav a')).toHaveCount(1);
    const clear = page.locator('#search-host').getByRole('button', { name: 'Clear', exact: true });
    await expect(clear).toBeVisible();
    await box.press('Escape');
    await expect(box).toHaveValue('');
    await expect(page.locator('#example-nav a')).toHaveCount(all);
    await box.fill('zzzz-nothing');
    await expect(page.locator('#no-results')).toBeVisible();
    await clear.click();
    await expect(box).toBeFocused();
    await expect(page.locator('#no-results')).toBeHidden();
    await page.screenshot({ path: 'artifacts/studio-search.png', clip: { x: 0, y: 40, width: 360, height: 220 } });
    expect(errors).toEqual([]);
});
