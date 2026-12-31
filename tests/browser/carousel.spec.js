import { test, expect } from '@playwright/test';

test('carousel wraps, expands the selected slide and restores it after dismissal', async ({ page }) => {
    await page.goto('/#example/carousel');
    await expect(page.locator('#feedback')).toContainText('Preview ready');
    const frame = page.frameLocator('#preview');
    const button = name => frame.getByRole('button', { name });
    const slide = frame.locator('.sample-slide:visible');
    await expect(slide).toHaveText('First Slide');
    await expect(frame.locator('.afx-carousel-dot')).toHaveCount(3);
    await button('Previous slide').click();
    await expect(slide).toHaveText('Third Slide');
    await button('Next slide').click();
    await expect(slide).toHaveText('First Slide');
    await button('Show slide 2 of 3').click();
    await button('Open overlay').click();
    const dialog = frame.getByRole('dialog');
    await expect(dialog).toContainText('Second Slide');
    await expect(slide).toHaveText('Second Slide');
    await page.keyboard.press('ArrowRight');
    await expect(slide).toHaveText('Third Slide');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(slide).toHaveText('Third Slide');
    await button('Open overlay').click();
    await button('Close carousel').click();
    await expect(dialog).toHaveCount(0);
    await expect(button('Open overlay')).toBeFocused();
});

test('carousel only rotates when enabled and respects the selected interval', async ({ page }) => {
    await page.clock.install();
    await page.goto('/examples/bootstrap.html?ex=carousel');
    const slide = page.locator('.sample-slide:visible');
    await expect(slide).toHaveText('First Slide');
    await page.clock.fastForward(10000);
    await expect(slide).toHaveText('First Slide');
    await page.getByLabel('Seconds per slide').fill('2');
    await page.getByLabel('Auto-rotate').check();
    await page.clock.fastForward(1000);
    await expect(slide).toHaveText('First Slide');
    await page.clock.fastForward(1000);
    await expect(slide).toHaveText('Second Slide');
    await page.getByLabel('Auto-rotate').uncheck();
    await page.clock.fastForward(10000);
    await expect(slide).toHaveText('Second Slide');
});
