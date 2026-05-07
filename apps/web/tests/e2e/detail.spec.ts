import { test, expect } from './fixtures/auth.fixture';

/**
 * express-k2y — US3: Open a Record Detail and Audit History
 * Tests: detail page load, field assertions, audit section, back-navigation
 * @us3 @detail @audit
 */

// 'inventory' is always seeded by auth.fixture — safe to use directly
const SEED_SLUG = 'inventory';

test.describe('Module Detail Page (US3)', () => {
  test('@us3 @detail navigating to a module detail shows all fields', async ({ authenticatedPage: page }) => {
    await page.goto(`/modules/${SEED_SLUG}`);
    await expect(page).toHaveURL(`/modules/${SEED_SLUG}`, { timeout: 10000 });

    // h1 rendered by PageHeader with module's displayNameVi
    await expect(page.locator('main h1')).toBeVisible({ timeout: 5000 });

    // Basic info section heading
    await expect(page.getByText('Thông tin cơ bản')).toBeVisible({ timeout: 5000 });

    // Key field labels — values from vi.json translations
    await expect(page.getByText('Mã mô-đun')).toBeVisible();
    await expect(page.getByText('Tên mô-đun')).toBeVisible();   // vi.json: module.name = "Tên mô-đun"
    await expect(page.getByText('Đường dẫn (Route)')).toBeVisible();
    await expect(page.getByText('Trạng thái', { exact: true })).toBeVisible();
  });

  test('@us3 @audit detail page shows audit trail section', async ({ authenticatedPage: page }) => {
    await page.goto(`/modules/${SEED_SLUG}`);
    await expect(page.locator('main h1')).toBeVisible({ timeout: 10000 });

    // Audit trail section heading (h2 with Nhật ký thay đổi)
    await expect(page.getByText('Nhật ký thay đổi')).toBeVisible({ timeout: 5000 });
  });

  test('@us3 back navigation returns to module list', async ({ authenticatedPage: page }) => {
    await page.goto(`/modules/${SEED_SLUG}`);
    await expect(page.locator('main h1')).toBeVisible({ timeout: 10000 });

    // The detail page has a "Quay lại" ghost button (ArrowLeft icon)
    await page.getByRole('button', { name: /Quay lại/ }).click();

    await expect(page).toHaveURL(/\/modules$/, { timeout: 10000 });
    await expect(page.locator('main h1').first()).toBeVisible({ timeout: 5000 });
  });
});
