import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const PASSWORD = 'e2e-secure-passphrase-2026';
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

async function register(page: Page, opts: { email: string; legalName: string; intent: 'buyer' | 'seller'; country: string }) {
  await page.goto(`/register?intent=${opts.intent}`);
  await page.getByLabel('Full name').fill('E2E Tester');
  await page.getByLabel('Work email').fill(opts.email);
  await page.getByLabel('Password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByLabel('Registered business name').fill(opts.legalName);
  await page.getByLabel('Country of registration').selectOption(opts.country);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe('business onboarding', () => {
  test('register forms are accessible', async ({ page }) => {
    await page.goto('/register');
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(r.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? '')).map((v) => v.id)).toEqual([]);
  });

  test('validation errors are shown and announced', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel('Password').fill('short');
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('alert').filter({ hasText: '12 characters' })).toBeVisible();
    await expect(page.getByText('Use at least 12 characters')).toBeVisible();
  });

  test('an Indian manufacturer registers, sees the dashboard, invites a colleague, and signs out', async ({ page }) => {
    const email = `seller.${uid()}@example.test`;
    await register(page, { email, legalName: `E2E Precision Castings ${uid()}`, intent: 'seller', country: 'IN' });
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Good to see you');
    await expect(page.getByText('Seller', { exact: true })).toBeVisible();
    await expect(page.getByText('Not verified')).toBeVisible();

    await page.getByRole('link', { name: 'Team' }).first().click();
    await expect(page.getByRole('cell', { name: /E2E Tester \(you\)/ })).toBeVisible();
    await page.getByRole('button', { name: 'Invite member' }).click();
    const invitee = `colleague.${uid()}@example.test`;
    await page.getByLabel('Email').fill(invitee);
    await page.getByLabel('Role').selectOption('sales_manager');
    await page.getByRole('button', { name: 'Send invitation' }).click();
    await expect(page.getByText(invitee)).toBeVisible();
    await expect(page.getByText('pending')).toBeVisible();

    await page.getByRole('link', { name: 'Activity' }).first().click();
    await expect(page.getByRole('cell', { name: 'Team member invited' })).toBeVisible();
    await expect(page.getByRole('cell', { name: 'Organisation created' })).toBeVisible();

    await page.getByRole('button', { name: 'Sign out' }).first().click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);

    // Sign back in.
    await page.getByLabel('Work email').fill(email);
    await page.getByLabel('Password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('wrong password shows a generic error', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Work email').fill(`nobody.${uid()}@example.test`);
    await page.getByLabel('Password').fill('not-the-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'incorrect' })).toContainText('Email or password is incorrect');
  });

  test('an international buyer registers and can start MFA enrolment', async ({ page }) => {
    await register(page, { email: `buyer.${uid()}@example.test`, legalName: `E2E Atlantic Sourcing ${uid()}`, intent: 'buyer', country: 'US' });
    await expect(page.getByText('Buyer', { exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Security' }).first().click();
    await page.getByRole('button', { name: 'Set up two-step verification' }).click();
    await expect(page.getByAltText('QR code for your authenticator app')).toBeVisible();
  });

  test('a signed-out visitor is redirected away from the dashboard', async ({ page }) => {
    await page.goto('/dashboard/team');
    await expect(page).toHaveURL(/\/login\?next=/);
  });
});
