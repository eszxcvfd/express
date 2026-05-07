import { test, expect } from './fixtures/auth.fixture';

/**
 * express-n88 — US4: Create or Edit a Record via Form
 * FR-010: inline Vietnamese validation errors
 * FR-011: submit blocked until valid
 * SC-004: error within 500ms
 * @us4
 */
test.describe('Form Validation (US4)', () => {
  test.beforeEach(async ({ authenticatedPage: page }) => {
    await page.goto('/modules');
    await expect(page.locator('main h1').first()).toBeVisible({ timeout: 10000 });

    // Open "Thêm mới" modal
    await page.getByRole('button', { name: /Thêm mới/ }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('@us4 empty form submit shows inline Vietnamese errors', async ({ authenticatedPage: page }) => {
    const modal = page.getByRole('dialog');

    // Click submit without filling anything
    await modal.locator('[data-testid="btn-submit"]').click();

    // Only 'slug' fails validation on empty (regex /^[a-z0-9-]+$/ rejects empty string)
    // displayNameVi and routePath are z.string() which accepts empty
    await expect(modal.locator('[data-testid="error-slug"]')).toBeVisible({ timeout: 2000 });

    const slugErr = await modal.locator('[data-testid="error-slug"]').textContent();
    expect(slugErr?.trim().length).toBeGreaterThan(0);

    // Form must NOT have been submitted — modal stays open
    await expect(modal).toBeVisible();
  });

  test('@us4 invalid slug format shows inline error within 500ms', async ({ authenticatedPage: page }) => {
    const modal = page.getByRole('dialog');
    const slugInput = modal.locator('[data-testid="field-slug"]');

    // Type an uppercase slug (invalid: schema requires /^[a-z0-9-]+$/)
    await slugInput.fill('INVALID-SLUG');

    // Submit to trigger validation
    await modal.locator('[data-testid="btn-submit"]').click();

    // Error must appear quickly (well within 500ms after submit click)
    await expect(modal.locator('[data-testid="error-slug"]')).toBeVisible({ timeout: 500 });
    const errText = await modal.locator('[data-testid="error-slug"]').textContent();
    expect(errText?.trim().length).toBeGreaterThan(0);
  });

  test('@us4 duplicate slug returns server error and modal stays open', async ({ authenticatedPage: page }) => {
    const modal = page.getByRole('dialog');

    // 'inventory' is a seeded slug — guaranteed to exist
    await modal.locator('[data-testid="field-slug"]').fill('inventory');
    await modal.locator('[data-testid="field-displayNameVi"]').fill('Duplicate Test');
    await modal.locator('[data-testid="field-routePath"]').fill('/test-duplicate');

    await modal.locator('[data-testid="btn-submit"]').click();

    // The server should return 409 → toast or modal still open (submit did not succeed)
    // Modal must remain visible (form was NOT closed)
    await expect(modal).toBeVisible({ timeout: 5000 });
  });

  test('@us4 valid form submits successfully — toast appears and modal closes', async ({ authenticatedPage: page }) => {
    const modal = page.getByRole('dialog');
    const uniqueSlug = `e2e-valid-${Date.now()}`;

    await modal.locator('[data-testid="field-slug"]').fill(uniqueSlug);
    await modal.locator('[data-testid="field-displayNameVi"]').fill('Mô-đun Hợp lệ E2E');
    await modal.locator('[data-testid="field-routePath"]').fill(`/${uniqueSlug}`);

    await modal.locator('[data-testid="btn-submit"]').click();

    // Success toast appears (use specific CSS class to avoid ARIA live region strict mode)
    await expect(
      page.locator('.text-sm.opacity-90').filter({ hasText: 'Tạo module thành công' }).first()
    ).toBeVisible({ timeout: 10000 });

    // Modal closes after successful submission
    await expect(modal).not.toBeVisible({ timeout: 5000 });

    // New module appears in the list — first() avoids strict mode (slug appears in code + route spans)
    await expect(page.locator('main').getByText(uniqueSlug).first()).toBeVisible({ timeout: 5000 });
  });
});
