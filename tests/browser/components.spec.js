import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    page.runtimeErrors = [];
    page.on('pageerror', error => page.runtimeErrors.push(error.message));
});
test.afterEach(async ({ page }) => { expect(page.runtimeErrors).toEqual([]); });

async function choose(page, id) {
    await page.goto('/#example/' + id);
    await expect(page.locator('#feedback')).toContainText('Preview ready');
    return page.frameLocator('#preview');
}

for (const [example, tag, label, value] of [
    ['textbox', 'text-box', 'Project name', 'Clear me'],
    ['numberbox', 'number-box', 'Quantity', '42'],
    ['currencybox', 'currency-box', 'Invoice amount', '42.50'],
    ['maskedtextbox', 'masked-text-box', 'Phone', '3175551234']
]) {
    test(`${tag} clears with the combo-style button and keeps input focus`, async ({ page }) => {
        const frame = await choose(page, example);
        const input = frame.getByLabel(label);
        const field = frame.locator(tag).first();
        await input.fill(value);
        const clear = field.getByRole('button', { name: 'Clear', exact: true });
        await expect(clear).toHaveClass(/afx-combo-clear/);
        await clear.click();
        await expect(input).toBeFocused();
        await expect(clear).toHaveCount(0);
        if (tag === 'masked-text-box') await expect(input).toHaveValue('(___) ___-____');
        else await expect(input).toHaveValue('');
        await input.press('Tab');
        await expect(input).toHaveValue('');
        await expect(field.getByRole('alert')).toHaveText('This field is required.');
    });
}

test('text box counts characters, enforces its limit and validates on blur', async ({ page }) => {
    const frame = await choose(page, 'textbox');
    const name = frame.getByLabel('Project name');
    const field = frame.locator('text-box').first();
    await expect(field.locator('.afx-meta')).toHaveText('6/40');
    await name.fill('Gemini');
    await name.pressSequentially(' program');
    await expect(field.locator('.afx-meta')).toHaveText('14/40');
    await expect(frame.locator('pre')).toContainText('"Name": "Gemini program"');
    await name.fill('x'.repeat(60));
    await expect(name).toHaveValue('x'.repeat(40));
    await name.fill('');
    await name.press('Tab');
    await expect(field.getByRole('alert')).toHaveText('This field is required.');
    const code = frame.getByLabel('Reference code');
    await code.fill('ab');
    await code.press('Enter');
    await expect(frame.getByRole('status')).toHaveText('Enter pressed');
    await code.press('Tab');
    await expect(frame.locator('text-box').nth(1).getByRole('alert')).toHaveText('Enter at least 4 characters.');
    await frame.getByRole('button', { name: 'Reset from parent' }).click();
    await expect(code).toHaveValue('');
    await page.locator('#preview').screenshot({ path: 'artifacts/component-text-box.png' });
});

test('number box filters keystrokes, clamps to its range and steps with arrow keys', async ({ page }) => {
    const frame = await choose(page, 'numberbox');
    const quantity = frame.getByLabel('Quantity');
    await quantity.fill('');
    await quantity.pressSequentially('5x0-0.');
    await expect(quantity).toHaveValue('500');
    await quantity.press('Tab');
    await expect(quantity).toHaveValue('99');
    await expect(frame.locator('pre')).toContainText('"Quantity": 99');
    const weight = frame.getByLabel('Weight');
    await weight.fill('');
    await weight.pressSequentially('7.1259');
    await expect(weight).toHaveValue('7.12');
    // Deleting from the middle keeps the caret where the user left it.
    await weight.press('Home'); await weight.press('ArrowRight'); await weight.press('Delete');
    await weight.pressSequentially('.');
    await expect(weight).toHaveValue('7.12');
    const discount = frame.getByLabel('Discount');
    await discount.press('ArrowUp'); await discount.press('ArrowUp');
    await expect(discount).toHaveValue('20');
    const units = frame.getByLabel('Units shipped');
    await expect(units).toHaveValue('1,250,000');
    await units.focus();
    await expect(units).toHaveValue('1250000');
    await page.locator('#preview').screenshot({ path: 'artifacts/component-number-box.png' });
});

test('currency box formats when idle, edits plain text and posts a plain decimal', async ({ page }) => {
    const frame = await choose(page, 'currencybox');
    const amount = frame.getByLabel('Invoice amount');
    await expect(amount).toHaveValue('1,234.50');
    await amount.click();
    await expect(amount).toHaveValue('1234.50');
    await amount.fill('');
    await amount.pressSequentially('$2,000.999');
    await expect(amount).toHaveValue('2000.99');
    const deposit = frame.getByLabel('Deposit');
    await deposit.fill('900');
    await deposit.press('Tab');
    await expect(deposit).toHaveValue('500.00');
    await expect(amount).toHaveValue('2,000.99');
    await expect(frame.locator('.result h2')).toHaveText('$1,480.99');
    await page.locator('#preview').screenshot({ path: 'artifacts/component-currency-box.png' });
    await frame.getByRole('button', { name: 'Submit form' }).click();
    await expect(frame.getByRole('status')).toHaveText('Form data: Amount=2000.99&Deposit=500.00&Adjustment=-20.00');
});

test('masked text box steps over literals, handles backspace and paste, and validates on blur', async ({ page }) => {
    const frame = await choose(page, 'maskedtextbox');
    const phone = frame.getByRole('textbox', { name: 'Phone', exact: true });
    await expect(phone).toHaveValue('(317) 555-1234');
    await phone.fill('');
    await phone.press('Tab');
    await expect(frame.locator('masked-text-box').first().getByRole('alert')).toHaveText('This field is required.');
    await phone.click();
    await expect(phone).toHaveValue('(___) ___-____');
    await phone.pressSequentially('812a55');
    await expect(phone).toHaveValue('(812) 55_-____');
    await phone.press('Backspace'); await phone.press('Backspace'); await phone.press('Backspace');
    await expect(phone).toHaveValue('(81_) ___-____');
    await phone.pressSequentially('2555019');
    await expect(phone).toHaveValue('(812) 555-019_');
    await phone.press('Tab');
    await expect(frame.locator('masked-text-box').first().getByRole('alert')).toHaveText('Fill in the complete format: (___) ___-____');

    const ssn = frame.getByLabel('SSN');
    await ssn.click();
    await ssn.pressSequentially('123456789');
    await expect(ssn).toHaveValue('123-45-6789');
    await expect(frame.locator('pre')).toContainText('"Ssn": "123456789"');

    const part = frame.getByLabel('Part number');
    await part.click();
    await part.pressSequentially('ab12x34');
    await expect(part).toHaveValue('AB-1234');

    const appointment = frame.getByLabel('Appointment');
    await appointment.click();
    await appointment.pressSequentially('0930p');
    await expect(appointment).toHaveValue('09:30 #M');
    await appointment.pressSequentially('P');
    await expect(frame.locator('pre')).toContainText('"Appointment": "09:30 PM"');

    await frame.getByRole('button', { name: 'Fill from parent' }).click();
    await expect(frame.getByLabel('Mobile')).toHaveValue('(812) 555-0199');
    await expect(frame.getByLabel('ZIP+4')).toHaveValue('46204-1234');
    await phone.fill('');
    await phone.pressSequentially('3175551234');
    await frame.getByRole('button', { name: 'Submit form' }).click();
    await expect(frame.getByRole('status')).toContainText('Form data: Phone=3175551234&Mobile=%28812%29+555-0199&Zip=46201&Zip4=462041234&Ssn=123456789&Ein=&BirthDate=&Card=&Part=AB1234&Ip=192.168.1.10');
    await page.locator('#preview').screenshot({ path: 'artifacts/component-masked-text-box.png' });
});

test('multi-select works with the pointer and the keyboard, for objects and IDs', async ({ page }) => {
    const frame = await choose(page, 'multiselect');
    const team = frame.locator('multi-select').first();
    const toggle = frame.getByRole('button', { name: 'Choose your team' });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await team.getByLabel('Ada Lovelace', { exact: true }).check();
    await team.getByLabel('Alan Turing', { exact: true }).check();
    await expect(team.locator('.afx-chip')).toHaveCount(2);
    await expect(team.locator('.afx-meta')).toHaveText('2 selected');
    await expect(frame.getByRole('status')).toHaveText('Alan Turing added. 2 selected.');
    await page.locator('#preview').screenshot({ path: 'artifacts/component-multi-select.png' });
    // Pressing outside closes the popup; chips stay removable.
    await frame.locator('pre').click();
    await expect(team.locator('.afx-popup')).toHaveCount(0);
    await team.getByRole('button', { name: 'Remove Ada Lovelace' }).click();
    await expect(team.locator('.afx-chip')).toHaveCount(1);
    await expect(toggle).toBeFocused();
    // Keyboard: open, move, toggle, close.
    await toggle.press('ArrowDown');
    await expect(team.getByLabel('Ada Lovelace', { exact: true })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');
    await expect(team.locator('.afx-chip')).toHaveCount(2);
    await page.keyboard.press('Escape');
    await expect(team.locator('.afx-popup')).toHaveCount(0);
    await expect(toggle).toBeFocused();
    // The second control is bound to IDs and has a filter.
    const reviewers = frame.locator('multi-select').nth(1);
    await expect(reviewers.locator('.afx-chip')).toHaveCount(2);
    await frame.getByRole('button', { name: 'Reviewers (bound to IDs)' }).click();
    await reviewers.getByRole('textbox', { name: 'Filter…' }).fill('kat');
    await expect(reviewers.locator('.afx-option')).toHaveCount(1);
    await reviewers.getByRole('button', { name: 'Select all' }).click();
    await expect(frame.locator('pre')).toContainText(/"ReviewerIds": \[\s*2,\s*4,\s*3\s*\]/);
    await page.keyboard.press('Tab'); await page.keyboard.press('Tab'); await page.keyboard.press('Tab');
    await expect(reviewers.locator('.afx-popup')).toHaveCount(0);
    await frame.getByRole('button', { name: 'Reload people' }).click();
    await expect(reviewers.locator('.afx-chip')).toHaveCount(3);
    await frame.getByRole('button', { name: 'Clear from parent' }).click();
    await expect(frame.locator('.afx-chip')).toHaveCount(0);
});

test('multi-column combo box filters loaded items and searches the server after a pause', async ({ page }) => {
    const frame = await choose(page, 'combobox');
    const lead = frame.locator('multi-column-combo-box').first();
    const input = frame.getByRole('combobox', { name: 'Team lead (loaded with the page)' });
    await lead.getByRole('button', { name: 'Show options' }).click();
    await expect(input).toBeFocused();
    await expect(lead.locator('.afx-grid-head .afx-grid-cell')).toHaveText(['Name', 'Hometown', 'State', 'Country']);
    await expect(lead.locator('.afx-grid-row')).toHaveCount(60);
    await expect(lead.locator('.afx-grid-foot')).toHaveText('60 items');
    // The header and every row share one set of column positions.
    const edges = selector => lead.locator(selector).first().locator('.afx-grid-cell').evaluateAll(cells => cells.map(cell => Math.round(cell.getBoundingClientRect().left)));
    expect(await edges('.afx-grid-row')).toEqual(await edges('.afx-grid-head'));
    await input.pressSequentially('indiana');
    await expect(lead.locator('.afx-grid-row')).toHaveCount(4);
    await expect(lead.locator('.afx-grid-active')).toContainText('Amelia Hartwell');
    await page.locator('#preview').screenshot({ path: 'artifacts/component-combo-box.png' });
    await input.press('ArrowDown');
    await input.press('Enter');
    await expect(input).toHaveValue('Daniel Abernathy');
    await expect(lead.locator('.afx-popup')).toHaveCount(0);
    await expect(frame.getByRole('status')).toHaveText('Team lead: Daniel Abernathy of Fort Wayne, United States.');
    await expect(frame.locator('pre')).toContainText('"Hometown": "Fort Wayne"');
    // Typed text that is not picked is discarded when the dropdown closes.
    await input.fill('zzz');
    await expect(lead.locator('.afx-empty')).toHaveText('No matches');
    await frame.locator('pre').click();
    await expect(input).toHaveValue('Daniel Abernathy');
    // The pointer picks a row and focus stays in the input.
    await input.press('Alt+ArrowDown');
    await expect(lead.locator('.afx-grid-selected')).toContainText('Daniel Abernathy');
    await lead.locator('.afx-grid-row', { hasText: 'Hiro Tanabe' }).click();
    await expect(input).toHaveValue('Hiro Tanabe');
    await expect(input).toBeFocused();
    await lead.getByRole('button', { name: 'Clear' }).click();
    await expect(input).toHaveValue('');
    await expect(frame.getByRole('status')).toHaveText('Team lead cleared.');

    // The second box has no items: it asks /api/people once typing pauses.
    const reviewer = frame.locator('multi-column-combo-box').nth(1);
    const search = frame.getByRole('combobox', { name: 'Reviewer (searched on the server, bound to an ID)' });
    const requests = [];
    page.on('request', request => { if (request.url().includes('/api/people')) requests.push(new URL(request.url()).searchParams.get('q')); });
    await search.pressSequentially('swed', { delay: 30 });
    await expect(reviewer.locator('.afx-grid-row')).toHaveCount(2);
    expect(requests).toEqual(['swed']);
    await expect(reviewer.locator('.afx-grid-row').first()).toContainText('Jonas Lindqvist');
    await search.press('Enter');
    await expect(search).toHaveValue('Jonas Lindqvist');
    await expect(frame.locator('pre')).toContainText('"ReviewerId": 4');
    await expect(reviewer.locator('input[type=hidden]')).toHaveValue('4');
    await frame.getByRole('button', { name: 'Clear from parent' }).click();
    await expect(search).toHaveValue('');
});

test('components follow the dark theme and fit a narrow viewport', async ({ page }) => {
    await page.goto('/#example/currencybox');
    await page.locator('#theme-toggle').click();
    for (const id of ['textbox', 'multiselect', 'combobox']) {
        const frame = await choose(page, id);
        if (id === 'multiselect') await frame.getByRole('button', { name: 'Choose your team' }).click();
        if (id === 'combobox') await frame.getByRole('button', { name: 'Show options' }).first().click();
        await page.locator('#preview').screenshot({ path: 'artifacts/component-' + id + '-dark.png' });
    }
    await page.locator('#theme-toggle').click();
    await page.setViewportSize({ width: 390, height: 844 });
    const frame = await choose(page, 'numberbox');
    expect(await frame.locator('body').evaluate(body => body.scrollWidth <= body.clientWidth)).toBe(true);
});
