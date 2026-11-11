import { test, expect } from '@playwright/test';

test('Razor injects data, both event spellings work, and the native form posts safely', async ({ page }) => {
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    await expect(page.locator('#Name')).toHaveValue('Blake from Razor');
    await expect(page.locator('#greeting')).toHaveText('Hello, Blake from Razor!');
    await page.getByRole('button', { name: 'Clear via x-on:click' }).click();
    await expect(page.locator('#Name')).toHaveValue('');
    await page.locator('#Name').fill('Temporary');
    await page.getByRole('button', { name: 'Clear via escaped @click' }).click();
    await expect(page.locator('#Name')).toHaveValue('');
    const value = 'Blake "<script>alert(1)</script>" & friends';
    await page.locator('#Name').fill(value);
    await page.getByRole('button', { name: 'Submit to Razor handler' }).click();
    await expect(page.locator('#server-result')).toHaveText('Server received: ' + value);
    await expect(page.locator('#Name')).toHaveValue(value);
    await expect(page.locator('#greeting')).toHaveText('Hello, ' + value + '!');
    await expect(page.locator('#greeting script')).toHaveCount(0);
    expect(errors).toEqual([]);
    await page.screenshot({ path: 'artifacts/razor.png', fullPage: true });
});
