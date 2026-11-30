import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
    page.runtimeErrors = [];
    page.on('pageerror', error => page.runtimeErrors.push(error.message));
    await page.goto('/#example/dropdownbutton');
    await expect(page.locator('#feedback')).toContainText('Preview ready');
});
test.afterEach(async ({ page }) => { expect(page.runtimeErrors).toEqual([]); });

const result = frame => frame.locator('.result p');

test('opens a grouped menu in the top layer with links filled in from its data', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const dropdown = frame.locator('dropdown-button').first();
    const button = dropdown.getByRole('button', { name: 'Actions' });
    const menu = dropdown.getByRole('menu');

    await expect(button).toHaveAttribute('aria-haspopup', 'menu');
    await expect(button).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toBeHidden();

    await button.click();
    await expect(menu).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(await menu.evaluate(element => element.matches(':popover-open'))).toBe(true);
    await expect(dropdown.locator('.afx-menu-header')).toHaveText(['Record', 'Share']);
    await expect(dropdown.getByRole('separator')).toHaveCount(2);
    await expect(menu.getByRole('menuitem')).toHaveCount(6);
    await expect(menu.getByRole('menuitem', { name: 'View profile' })).toBeFocused();
    await expect(menu.getByRole('menuitem', { name: 'Edit' })).toHaveAttribute('href', '#people/1/edit?name=Amelia%20Hartwell');
    const map = menu.getByRole('menuitem', { name: 'Open map in a new tab' });
    await expect(map).toHaveAttribute('target', '_blank');
    await expect(map).toHaveAttribute('rel', 'noopener noreferrer');

    // Below the button, lined up with its start edge.
    const [buttonBox, menuBox] = [await button.boundingBox(), await menu.boundingBox()];
    expect(Math.round(menuBox.x)).toBe(Math.round(buttonBox.x));
    expect(menuBox.y).toBeGreaterThan(buttonBox.y + buttonBox.height);
    await page.screenshot({ path: 'artifacts/dropdown-button-menu.png' });

    // A link is reported and, with Follow links off, does not navigate.
    await menu.getByRole('menuitem', { name: 'Edit' }).click();
    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();
    await expect(result(frame)).toHaveText('Edit for Amelia Hartwell: would open #people/1/edit?name=Amelia%20Hartwell');
    expect(await frame.locator('body').evaluate(() => location.hash)).toBe('');

    // Choosing another record changes what the links point at.
    await frame.locator('select').selectOption({ label: 'Priya Raman' });
    await button.click();
    await expect(menu.getByRole('menuitem', { name: 'View profile' })).toHaveAttribute('href', '#people/3');
    await menu.getByRole('menuitem', { name: 'Email' }).click();
    await expect(result(frame)).toHaveText('Email for Priya Raman: command "email"');
    await button.click();
    await menu.getByRole('menuitem', { name: 'Delete' }).click();
    await expect(result(frame)).toHaveText('Delete Priya Raman? (Nothing was deleted.)');
});

test('follows the menu button keyboard pattern', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const dropdown = frame.locator('dropdown-button').nth(1);
    const button = dropdown.getByRole('button', { name: 'New' });
    const menu = dropdown.getByRole('menu');
    const item = name => menu.getByRole('menuitem', { name });

    await button.focus();
    await page.keyboard.press('ArrowDown');
    await expect(item('Person')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(item('Organization')).toBeFocused();
    await page.keyboard.press('End');
    // Disabled entries are reachable but do nothing.
    await expect(item('Import from Salesforce')).toBeFocused();
    await expect(item('Import from Salesforce')).toHaveAttribute('aria-disabled', 'true');
    await page.keyboard.press('Enter');
    await expect(menu).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await expect(item('Person')).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(item('Import from Salesforce')).toBeFocused();
    await page.keyboard.press('Home');
    await expect(item('Person')).toBeFocused();
    await page.keyboard.press('i');
    await expect(item('Import from CSV…')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();

    await page.keyboard.press('ArrowUp');
    await expect(item('Import from Salesforce')).toBeFocused();
    await page.keyboard.press('Home');
    await page.keyboard.press('Space');
    await expect(menu).toBeHidden();
    await expect(result(frame)).toHaveText('Person: command "new-person"');

    // A click outside closes it.
    await button.click();
    await expect(menu).toBeVisible();
    await frame.locator('h3').first().click();
    await expect(menu).toBeHidden();

    // Opening one menu closes another.
    await button.click();
    await frame.getByRole('button', { name: 'View' }).click();
    await expect(menu).toBeHidden();
    await expect(frame.locator('dropdown-button').nth(2).getByRole('menu')).toBeVisible();
});

test('icon-only and disabled buttons', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const more = frame.getByRole('button', { name: 'More options' });
    await expect(more).toHaveClass(/afx-menu-icon-only/);
    await more.click();
    const menu = frame.locator('dropdown-button').nth(3).getByRole('menu');
    await expect(menu).toBeVisible();
    // align="end": the menu's end edge lines up with the button's.
    const [buttonBox, menuBox] = [await more.boundingBox(), await menu.boundingBox()];
    expect(Math.round(menuBox.x + menuBox.width)).toBe(Math.round(buttonBox.x + buttonBox.width));
    await page.keyboard.press('Escape');
    await expect(frame.getByRole('button', { name: 'Disabled' })).toBeDisabled();
});

test('one list of actions serves every row, with per-row text, disabled and hidden entries', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const row = name => frame.locator('.person-row', { hasText: name });
    const open = async name => { await row(name).getByRole('button', { name: 'Actions' }).click(); return row(name).getByRole('menu'); };

    let menu = await open('Marcus Delgado');
    await expect(menu.getByRole('menuitem', { name: 'Open' })).toHaveAttribute('href', '#people/2');
    await expect(menu.getByRole('menuitem', { name: 'Email Marcus' })).not.toHaveAttribute('aria-disabled');
    await expect(menu.getByRole('menuitem', { name: 'Restore' })).toHaveCount(0);
    await menu.getByRole('menuitem', { name: 'Archive' }).click();
    // The action re-renders the menu, removing the entry that was clicked; the menu still closes.
    await expect(menu).toBeHidden();
    await expect(result(frame)).toHaveText('Archived Marcus Delgado');
    await expect(row('Marcus Delgado')).toContainText('archived');

    menu = await open('Marcus Delgado');
    await expect(menu.getByRole('menuitem', { name: 'Archive' })).toHaveCount(0);
    await expect(menu.getByRole('menuitem', { name: 'Restore' })).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: 'Email Marcus' })).toHaveAttribute('aria-disabled', 'true');
    await menu.getByRole('menuitem', { name: 'Email Marcus' }).click({ force: true }); // Playwright will not click aria-disabled otherwise
    await expect(menu).toBeVisible();
    await menu.getByRole('menuitem', { name: 'Restore' }).click();
    await expect(result(frame)).toHaveText('Restored Marcus Delgado');
});

test('markup between the tags becomes menu entries in the page scope', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const dropdown = frame.locator('dropdown-button', { hasText: 'Share' });
    await dropdown.getByRole('button', { name: 'Share Amelia Hartwell' }).click();
    const menu = dropdown.getByRole('menu');
    await expect(menu.getByRole('menuitem')).toHaveText(['Email a link', 'Copy link', 'Print']);
    await expect(menu.getByRole('separator')).toHaveCount(1);
    await page.keyboard.press('ArrowDown');
    await expect(menu.getByRole('menuitem', { name: 'Copy link' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(menu).toBeHidden();
    await expect(result(frame)).toHaveText('Copied link to Amelia Hartwell');
});

test('data table rows get an actions menu that is not clipped and does not click the row', async ({ page }) => {
    const frame = page.frameLocator('#preview');
    const table = frame.locator('data-table');
    const rows = table.locator('.afx-table-row');
    await expect(rows).toHaveCount(5);
    await expect(table.locator('th.afx-table-actions')).toHaveCount(1);
    const last = rows.last();
    await last.scrollIntoViewIfNeeded();
    await last.getByRole('button', { name: 'More actions' }).click();
    const menu = last.getByRole('menu');
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('menuitem', { name: 'Open' })).toHaveAttribute('href', '#people/5');

    // The table scrolls horizontally, which would clip an ordinary absolutely positioned popup.
    const hit = await menu.evaluate(element => {
        const rect = element.getBoundingClientRect();
        const at = y => element.contains(document.elementFromPoint(rect.left + rect.width / 2, y));
        return at(rect.top + 6) && at(rect.bottom - 6);
    });
    expect(hit).toBe(true);
    await page.screenshot({ path: 'artifacts/dropdown-button-table.png' });

    await menu.getByRole('menuitem', { name: 'Open' }).click();
    await expect(result(frame)).toHaveText('Open for Naomi Okafor: would open #people/5');
    await expect(menu).toBeHidden();
});
