import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test.describe('landing page', () => {
  test('renders the hero, key sections and has no horizontal overflow', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Connecting');
    for (const id of ['how', 'verification', 'pricing', 'faq']) await expect(page.locator(`#${id}`)).toBeAttached();
    await expect(page.getByText('Demo content').first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test('sends a strict nonce-based CSP and security headers', async ({ page }) => {
    const res = await page.goto('/');
    const h = res!.headers();
    expect(h['content-security-policy']).toMatch(/script-src 'self' 'nonce-[^']+' 'strict-dynamic'/);
    expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['x-powered-by']).toBeUndefined();
  });

  test('hero search navigates to results', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Search products, suppliers or HS codes').fill('cotton towels');
    await page.getByRole('button', { name: 'Search', exact: true }).first().click();
    await expect(page).toHaveURL(/\/search\?q=cotton/);
    await expect(page.getByRole('heading', { name: /organic cotton bath towels/i })).toBeVisible();
  });

  test('language selector switches to Hindi', async ({ page, isMobile }) => {
    test.skip(isMobile, 'selector is inside the mobile menu');
    await page.goto('/');
    await page.getByRole('banner').getByRole('combobox').selectOption('hi');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('भारतीय');
  });

  test('FAQ accordion is keyboard operable', async ({ page }) => {
    await page.goto('/#faq');
    const q = page.getByRole('button', { name: 'Does TradeBridge handle payments or escrow?' });
    await q.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText('does not hold customer funds or provide escrow').first()).toBeVisible();
  });

  test('has no serious accessibility violations', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
});
