import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    page.runtimeErrors = [];
    page.on('pageerror', error => page.runtimeErrors.push(error.message));
    await page.goto('/#example/toast');
    await expect(page.locator('#feedback')).toContainText('Preview ready');
});
test.afterEach(async ({ page }) => expect(page.runtimeErrors).toEqual([]));

const settled = locator => locator.evaluate(element => Promise.all(element.getAnimations().map(animation => animation.finished)));
const corners = locator => locator.evaluate(element => {
    const box = element.getBoundingClientRect(), html = document.documentElement;
    return { top: box.top, left: box.left, right: html.clientWidth - box.right, bottom: html.clientHeight - box.bottom };
});

test('the example shows toasts in the corners of the browser window, not its frame', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    await frame.getByRole('button', { name: 'Error', exact: true }).click();
    // The example runs in an iframe but sets toast.document to the top-level page.
    await expect(frame.locator('.afx-toast')).toHaveCount(0);
    const card = page.locator('body > .afx-toast-host .afx-toast-error');
    await expect(card.locator('.afx-toast-title')).toHaveText('NullException');
    await expect(card.locator('.afx-toast-message')).toHaveText('Object reference not set to an instance of an object.');
    await settled(card);
    expect(await page.locator('.afx-toast-host').evaluate(host => host.matches(':popover-open'))).toBe(true);
    const style = await card.evaluate(element => {
        const css = getComputedStyle(element), accent = getComputedStyle(element.querySelector('.afx-toast-accent'));
        return { background: css.backgroundColor, radius: css.borderTopLeftRadius, accent: accent.backgroundColor, accentWidth: accent.width, width: element.getBoundingClientRect().width };
    });
    // The site's examples/radii.css themes --afx-toast-radius to --site-radius (6px) over the library's 8px default.
    expect(style).toMatchObject({ background: 'rgb(68, 39, 38)', radius: '6px', accent: 'rgb(255, 153, 164)', accentWidth: '4px' });
    expect(style.width).toBeGreaterThanOrEqual(300);
    expect(style.width).toBeLessThanOrEqual(380);
    expect(await corners(card)).toMatchObject({ top: 16, right: 16 });
    await expect(page.locator('.afx-toast-live[role=alert]')).toHaveText(/NullException/);
    await card.getByRole('button', { name: 'Close notification' }).click();
    await expect(card).toHaveCount(0);
    await expect(frame.locator('.result')).toContainText('Last closed: closed-by-user');
});

test('toasts stack with an 8px gap, newest at the corner, and clicks pass around them', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const info = frame.getByRole('button', { name: 'Info', exact: true });
    await info.click();
    await info.click();
    const cards = page.locator('.afx-toast-top-right .afx-toast');
    await expect(cards).toHaveCount(2);
    await settled(cards.first());
    const [first, second] = await cards.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
    expect(Math.round(second.top - first.bottom)).toBe(8);
    // The host covers the window but does not swallow clicks outside the cards.
    await frame.getByRole('button', { name: 'Dismiss all', exact: true }).click();
    await expect(cards).toHaveCount(0);
    await expect(frame.locator('.result')).toContainText('0 open');
});

test('timed toasts close themselves and every corner is a window corner', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    await frame.getByLabel('Duration (ms)').fill('300');
    await frame.getByRole('combobox', { name: 'Corner' }).selectOption('bottom-left');
    await frame.getByRole('button', { name: 'Show toast', exact: true }).click();
    const card = page.locator('.afx-toast-bottom-left .afx-toast');
    await expect(card).toHaveCount(1);
    await expect(card.locator('.afx-toast-close')).toHaveCount(0);
    await settled(card);
    expect(await corners(card)).toMatchObject({ left: 16, bottom: 16 });
    await expect(card).toHaveCount(0);
    await expect(frame.locator('.result')).toContainText('Last closed: timeout');

    await frame.getByRole('button', { name: 'One in every corner', exact: true }).click();
    for (const [corner, edges] of [['top-left', { top: 16, left: 16 }], ['top-right', { top: 16, right: 16 }], ['bottom-left', { bottom: 16, left: 16 }], ['bottom-right', { bottom: 16, right: 16 }]]) {
        const toast = page.locator(`.afx-toast-${corner} .afx-toast`);
        await expect(toast).toHaveCount(1);
        await settled(toast);
        expect(await corners(toast)).toMatchObject(edges);
    }
    // Leaving the example removes its toasts from the window.
    await page.goto('/#example/pill');
    await expect(page.locator('#feedback')).toContainText('Preview ready');
    await expect(page.locator('.afx-toast')).toHaveCount(0);
});

test('on a plain page: window corners despite a transformed body, focus return, and modal dialogs', async ({ page }) => {
    await page.evaluate(() => {
        document.body.style.transform = 'translateX(0)'; // would trap position: fixed without the top layer
        const button = document.createElement('button');
        button.id = 'origin';
        button.textContent = 'Origin';
        document.body.prepend(button);
    });
    const show = (...args) => page.evaluate(args => import('/src/affinity.js').then(({ toast }) => { toast.info(...args); }), args);
    await show('Plain page', null, 0, 'bottom-right');
    const card = page.locator('.afx-toast-bottom-right .afx-toast');
    await settled(card);
    expect(await corners(card)).toMatchObject({ bottom: 16, right: 16 });

    const close = card.getByRole('button', { name: 'Close notification' });
    await page.locator('#origin').focus();
    await close.focus();
    await page.keyboard.press('Enter');
    await expect(card).toHaveCount(0);
    await expect(page.locator('#origin')).toBeFocused();

    await page.evaluate(() => {
        const dialog = document.createElement('dialog');
        dialog.textContent = 'Modal';
        document.body.append(dialog);
        dialog.showModal();
    });
    await page.evaluate(() => import('/src/affinity.js').then(({ toast }) => { toast.warning('Over the dialog'); }));
    const warning = page.locator('dialog .afx-toast-warning');
    await expect(warning).toBeVisible();
    await warning.getByRole('button', { name: 'Close notification' }).click();
    await expect(warning).toHaveCount(0);
    await page.locator('dialog').evaluate(dialog => dialog.close());
    await expect(page.locator('body > .afx-toast-host')).toHaveCount(1);
});
