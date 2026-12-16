import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const ADMIN_URL = process.env.ADMIN_URL ?? 'http://localhost:3001';
function demoPassword(): string {
  if (process.env.SEED_DEMO_PASSWORD) return process.env.SEED_DEMO_PASSWORD;
  const env = readFileSync(new URL('../../../.env', import.meta.url), 'utf8');
  return /^SEED_DEMO_PASSWORD=(.*)$/m.exec(env)?.[1]?.trim() ?? '';
}

test.describe('admin portal', () => {
  test('a customer account has no administrative access', async ({ page }) => {
    const email = `cust.${Date.now().toString(36)}@example.test`;
    await page.goto('/register?intent=buyer');
    await page.getByLabel('Full name').fill('Customer Person');
    await page.getByLabel('Work email').fill(email);
    await page.getByLabel('Password').fill('customer-passphrase-2026');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByLabel('Registered business name').fill(`Customer Co ${Date.now()}`);
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/dashboard/);
    // Same browser session on the admin app: the API refuses platform routes.
    await page.goto(ADMIN_URL);
    await expect(page.getByRole('heading', { name: 'No administrative access' })).toBeVisible();
  });

  test('staff can suspend an organisation with a reason, and it is audited', async ({ browser }) => {
    // A seller registers in its own context.
    const sellerCtx = await browser.newContext();
    const seller = await sellerCtx.newPage();
    const orgName = `Suspicious Exports ${Date.now().toString(36)}`;
    await seller.goto('/register?intent=seller');
    await seller.getByLabel('Full name').fill('Seller Person');
    await seller.getByLabel('Work email').fill(`susp.${Date.now().toString(36)}@example.test`);
    await seller.getByLabel('Password').fill('seller-passphrase-2026');
    await seller.getByRole('button', { name: 'Continue' }).click();
    await seller.getByLabel('Registered business name').fill(orgName);
    await seller.getByRole('checkbox').check();
    await seller.getByRole('button', { name: 'Create account' }).click();
    await expect(seller).toHaveURL(/dashboard/);

    const adminCtx = await browser.newContext();
    const admin = await adminCtx.newPage();
    await admin.goto(`${ADMIN_URL}/login`);
    await admin.getByLabel('Email').fill('admin@demo.tradebridge.local');
    await admin.getByLabel('Password').fill(demoPassword());
    await admin.getByRole('button', { name: 'Sign in' }).click();
    await expect(admin.getByRole('heading', { name: 'Platform overview' })).toBeVisible();
    await expect(admin.getByText(/Hash chain intact/)).toBeVisible();

    await admin.getByRole('link', { name: 'Organisations' }).click();
    const row = admin.getByRole('row', { name: new RegExp(orgName) });
    await row.getByRole('button', { name: 'Suspend' }).click();
    await admin.getByLabel('Reason').fill('E2E: suspected document fraud under review');
    await admin.getByRole('button', { name: 'Confirm' }).click();
    await expect(row.getByText('suspended')).toBeVisible();

    await admin.getByRole('link', { name: 'Audit log' }).click();
    await expect(admin.getByRole('cell', { name: 'admin.organization_suspended' }).first()).toBeVisible();

    // The seller's members lose access immediately.
    await seller.reload();
    await expect(seller.getByRole('heading', { name: `${orgName} is suspended` })).toBeVisible();
    await sellerCtx.close();
    await adminCtx.close();
  });
});
