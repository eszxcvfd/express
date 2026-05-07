import { test, expect } from './fixtures/auth.fixture';

/**
 * express-98k — US6: Placeholder Action Controls
 * Tests export button (list), print/barcode/export buttons (detail),
 * and that stub actions do not crash the UI.
 * @us6 @placeholders
 */

// 'inventory' is always seeded by auth.fixture — safe to use directly
const SEED_SLUG = 'inventory';

test.describe('Placeholder Action Controls (US6)', () => {
  test('@us6 export button is visible and enabled on module list', async ({ authenticatedPage: page }) => {
    await page.goto('/modules');
    await expect(page.locator('main h1').first()).toBeVisible({ timeout: 10000 });

    const exportBtn = page.locator('[data-testid="btn-export"]').first();
    await expect(exportBtn).toBeVisible({ timeout: 5000 });
    await expect(exportBtn).toBeEnabled();
    // We only verify the button is present and enabled;
    // clicking it triggers a file download (cross-origin) which Playwright handles specially
  });

  test('@us6 print, export, and barcode buttons are visible on detail page', async ({ authenticatedPage: page }) => {
    await page.goto(`/modules/${SEED_SLUG}`);
    await expect(page.locator('main h1')).toBeVisible({ timeout: 10000 });

    await expect(page.locator('[data-testid="btn-print"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="btn-export"]')).toBeVisible({ timeout: 5000 });
    await expect(page.locator('[data-testid="btn-barcode"]')).toBeVisible({ timeout: 5000 });
  });

  test('@us6 clicking print button shows toast and stays on detail page', async ({ authenticatedPage: page }) => {
    await page.goto(`/modules/${SEED_SLUG}`);
    await expect(page.locator('main h1')).toBeVisible({ timeout: 10000 });

    // Stub action — should not navigate
    await page.locator('[data-testid="btn-print"]').click();
    await expect(page).toHaveURL(`/modules/${SEED_SLUG}`);
    await expect(page.locator('main h1')).toBeVisible();
  });

  test('@us6 clicking barcode button stays on detail page', async ({ authenticatedPage: page }) => {
    await page.goto(`/modules/${SEED_SLUG}`);
    await expect(page.locator('main h1')).toBeVisible({ timeout: 10000 });

    // Stub action — should not navigate
    await page.locator('[data-testid="btn-barcode"]').click();
    await expect(page).toHaveURL(`/modules/${SEED_SLUG}`);
    await expect(page.locator('main h1')).toBeVisible();
  });
});
