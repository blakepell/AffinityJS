import { test, expect } from '@playwright/test';

// The controls must look the same on a Bootstrap page as on a plain one: Bootstrap's Reboot restyles
// bare elements, and the controls render into the page's light DOM. Each example is opened on
// examples/bootstrap.html without and with Bootstrap, its popups are opened one at a time, and the
// computed styles of every element the controls render are compared.
//
// When you add a control, add its gallery example here and to examples/bootstrap.html.
const examples = ['badgelabel', 'carousel', 'combobox', 'currencybox', 'datatable', 'datepicker', 'daterange', 'drawer', 'dropdownbutton',
    'gravatar', 'maskedtextbox', 'megamenu', 'multiselect', 'numberbox', 'pill', 'settingsitem', 'shield', 'tabcontrol', 'textbox',
    'timepicker', 'toast'];

// What opens a popup: each is clicked in turn and the page measured again.
const triggers = '.afx-menu-button, .afx-combo-button, button.afx-mega-top, [aria-haspopup]';

const properties = ['display', 'box-sizing', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left',
    'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'color', 'background-color',
    'border-top-width', 'border-right-width', 'border-bottom-width', 'border-left-width', 'border-top-style', 'border-bottom-style',
    'border-top-color', 'border-bottom-color', 'border-top-left-radius', 'border-bottom-right-radius', 'font-family', 'font-size',
    'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-align', 'text-decoration-line', 'text-transform',
    'caption-side', 'border-collapse', 'opacity', 'vertical-align', 'list-style-type', 'appearance', 'box-shadow'];

/** The computed styles of every element the controls render, in document order. */
function measure(properties) {
    const bodyFont = getComputedStyle(document.body).fontFamily;
    const elements = [...document.querySelectorAll('#harness-example-host *, body > dialog, body > dialog *, body > [class*="afx-"], body > [class*="afx-"] *')];
    const owned = element => {
        // Markup the page wrote, slotted or not, follows the page's styles; a page element styled
        // by an afx- class (an action button in a tab bar) is the control's to keep.
        const page = element.closest('[data-page]');
        if (!page || page.localName.includes('-')) return true;
        return [...element.classList].some(name => name.startsWith('afx-'));
    };
    const result = [];
    for (const element of elements) {
        if (!owned(element)) continue;
        const style = getComputedStyle(element);
        const parent = element.parentElement ? getComputedStyle(element.parentElement) : null;
        const name = element.localName + [...element.classList].filter(c => c.startsWith('afx-')).map(c => '.' + c).join('');
        if (!element.checkVisibility()) { result.push({ name, style: { display: 'none' } }); continue; }
        const values = {};
        for (const property of properties) values[property] = style.getPropertyValue(property);
        // The page's font is meant to differ: a control has only to inherit it.
        if (values['font-family'] === bodyFont) values['font-family'] = 'inherit';
        // Properties that do nothing here are left out, so only a visible difference fails.
        if (parent && /flex|grid/.test(parent.display) || !/inline|table-cell/.test(style.display)) delete values['vertical-align'];
        if (!['table', 'inline-table'].includes(style.display)) { delete values['caption-side']; delete values['border-collapse']; }
        // A button's auto appearance is its button appearance.
        if (element.localName === 'button' && values.appearance === 'auto') values.appearance = 'button';
        for (const side of ['top', 'bottom']) if (values[`border-${side}-width`] === '0px') { delete values[`border-${side}-style`]; delete values[`border-${side}-color`]; }
        result.push({ name, style: values });
    }
    return result;
}

async function snapshots(page, url) {
    await page.goto(url);
    await page.waitForSelector('body[data-harness-ready]');
    await page.waitForTimeout(100);
    const all = [await page.evaluate(measure, properties)];
    const count = await page.locator(triggers).count();
    for (let index = 0; index < count; index++) {
        const trigger = page.locator(triggers).nth(index);
        if (!(await trigger.isVisible()) || !(await trigger.isEnabled())) continue;
        await trigger.click();
        await page.waitForTimeout(200);
        all.push(await page.evaluate(measure, properties));
        await page.keyboard.press('Escape');
        await page.mouse.click(2, 2);
        await page.waitForTimeout(100);
    }
    return all;
}

/** Fails with every style that differs between the plain and the Bootstrap measurements. */
function expectSame(plain, bootstrap) {
    expect(bootstrap.length).toBe(plain.length);
    const differences = new Set();
    plain.forEach((snapshot, state) => {
        expect(bootstrap[state].map(entry => entry.name)).toEqual(snapshot.map(entry => entry.name));
        snapshot.forEach((entry, index) => {
            const other = bootstrap[state][index].style;
            for (const [property, value] of Object.entries(entry.style)) {
                if (other[property] !== value) differences.add(`${entry.name} ${property}: ${value} -> ${other[property]}`);
            }
        });
    });
    expect([...differences]).toEqual([]);
}

for (const example of examples) {
    test(`${example} looks the same on a Bootstrap page as on a plain one`, async ({ page }) => {
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        const plain = await snapshots(page, `/examples/bootstrap.html?ex=${example}&bs=0`);
        const bootstrap = await snapshots(page, `/examples/bootstrap.html?ex=${example}&bs=1`);
        expect(errors).toEqual([]);
        expectSame(plain, bootstrap);
    });
}

test('a confirmation dialog looks the same on a Bootstrap page as on a plain one', async ({ page }) => {
    const open = async query => {
        await page.goto(`/examples/bootstrap.html?ex=pill&${query}`);
        await page.waitForSelector('body[data-harness-ready]');
        await page.evaluate(async () => {
            const { dialog } = await import('/src/affinity.js');
            dialog.confirm('This cannot be undone.', { title: 'Delete the project?', danger: true });
        });
        await page.locator('.afx-dialog[open]').waitFor();
        await page.waitForTimeout(300);
        return [await page.evaluate(measure, properties)];
    };
    expectSame(await open('bs=0'), await open('bs=1'));
});

test.describe('the Bootstrap theme bridge', () => {
    const token = (page, selector, name) => page.locator(selector).first().evaluate((element, name) => getComputedStyle(element).getPropertyValue(name).trim(), name);

    test('is off unless a page opts in: the controls keep their own palette on a Bootstrap page', async ({ page }) => {
        await page.goto('/examples/bootstrap.html?ex=pill&bs=1');
        await page.waitForSelector('body[data-harness-ready]');
        await expect(page.locator('.afx-pill-info').first()).toHaveCSS('background-color', 'rgb(219, 234, 254)');
        await expect(page.locator('.afx-pill-info').first()).toHaveCSS('color', 'rgb(30, 64, 175)');
    });

    test('takes the colours and radius of the site\'s Bootstrap theme, a custom primary included', async ({ page }) => {
        await page.goto('/examples/bootstrap.html?ex=tabcontrol&bs=1&bridge=1');
        await page.waitForSelector('body[data-harness-ready]');
        await expect(page.locator('.afx-pill-info, .afx-tabs').first()).toBeVisible();
        expect(await token(page, '.afx-tabs', '--afx-accent')).toBe('#0d6efd');
        expect(await token(page, '.afx-tabs', '--afx-radius')).toBe('0.375rem');
        await page.evaluate(() => document.documentElement.style.setProperty('--bs-primary', '#6f42c1'));
        const selected = page.locator('tab-control:not([accent]) .afx-tab[aria-selected=true]').first();
        await expect(selected).toHaveCSS('color', 'rgb(111, 66, 193)');
    });

    test('follows Bootstrap\'s dark theme, on the page and on a nested container', async ({ page }) => {
        await page.goto('/examples/bootstrap.html?ex=pill&bs=1&bridge=1&dark=1');
        await page.waitForSelector('body[data-harness-ready]');
        await expect(page.locator('.afx-pill-info').first()).toHaveCSS('background-color', 'rgb(3, 22, 51)');

        // A dark section on a light page: the tokens are taken again under the nested data-bs-theme.
        await page.goto('/examples/bootstrap.html?ex=pill&bs=1&bridge=1');
        await page.waitForSelector('body[data-harness-ready]');
        await page.evaluate(() => document.getElementById('harness-example-host').setAttribute('data-bs-theme', 'dark'));
        await expect(page.locator('.afx-pill-info').first()).toHaveCSS('background-color', 'rgb(3, 22, 51)');
    });

});
