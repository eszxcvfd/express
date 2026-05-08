import { test, expect } from './fixtures/auth.fixture';

test.describe('User Management', () => {
  test.beforeEach(async ({ authenticatedPage: page }) => {
    await page.goto('/users');
    // Wait for the page header to confirm navigation
    await expect(page.getByRole('heading', { name: /Quản lý người dùng/i })).toBeVisible({ timeout: 10000 });
  });

  test('User list loads and shows table', async ({ authenticatedPage: page }) => {
    // The DataTable should be present
    const table = page.locator('table');
    await expect(table).toBeVisible({ timeout: 10000 });
  });

  test('Create user dialog opens and validates required fields', async ({ authenticatedPage: page }) => {
    await page.getByRole('button', { name: /Tạo tài khoản/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText(/Tạo tài khoản mới/i)).toBeVisible();

    // Submit without filling in anything
    await page.getByRole('button', { name: /^Tạo tài khoản$/i }).click();
    await expect(page.getByText(/Vui lòng điền đầy đủ/i)).toBeVisible({ timeout: 3000 });
  });

  test('Create user dialog can be dismissed', async ({ authenticatedPage: page }) => {
    await page.getByRole('button', { name: /Tạo tài khoản/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();

    await page.getByRole('button', { name: /Hủy/i }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 3000 });
  });

  test('Search filter updates the table', async ({ authenticatedPage: page }) => {
    const searchInput = page.locator('input[placeholder*="Tìm kiếm"]');
    await searchInput.fill('admin');
    // The debounce is 300ms — wait for refetch
    await page.waitForTimeout(500);
    // Table should still be present (result may be empty but no error)
    await expect(page.locator('table')).toBeVisible();
  });

  test('Status filter dropdown works', async ({ authenticatedPage: page }) => {
    const select = page.locator('select').first();
    await select.selectOption('active');
    await page.waitForTimeout(500);
    await expect(page.locator('table')).toBeVisible();
  });

  test('Edit dialog opens for existing user', async ({ authenticatedPage: page }) => {
    // Wait for at least one Sửa button to appear
    const editBtn = page.getByRole('button', { name: /^Sửa$/ }).first();
    await expect(editBtn).toBeVisible({ timeout: 10000 });
    await editBtn.click();

    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText(/Chỉnh sửa thông tin/i)).toBeVisible();

    await page.getByRole('button', { name: /Hủy/i }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 3000 });
  });

  test('Change role dialog opens for existing user', async ({ authenticatedPage: page }) => {
    const roleBtn = page.getByRole('button', { name: /^Vai trò$/ }).first();
    await expect(roleBtn).toBeVisible({ timeout: 10000 });
    await roleBtn.click();

    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText(/Thay đổi vai trò/i)).toBeVisible();
    await expect(page.getByText(/Lưu ý: Thay đổi vai trò/i)).toBeVisible();

    await page.getByRole('button', { name: /Hủy/i }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 3000 });
  });

  test('Change status dialog opens for existing user', async ({ authenticatedPage: page }) => {
    const statusBtn = page.getByRole('button', { name: /^Trạng thái$/ }).first();
    await expect(statusBtn).toBeVisible({ timeout: 10000 });
    await statusBtn.click();

    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText(/Thay đổi trạng thái/i)).toBeVisible();

    await page.getByRole('button', { name: /Hủy/i }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 3000 });
  });

  test('Change password dialog validates min length', async ({ authenticatedPage: page }) => {
    const pwdBtn = page.getByRole('button', { name: /^Mật khẩu$/ }).first();
    await expect(pwdBtn).toBeVisible({ timeout: 10000 });
    await pwdBtn.click();

    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText(/Đổi mật khẩu/i)).toBeVisible();

    // Fill short password
    const inputs = page.locator('[type="password"]');
    await inputs.nth(0).fill('short');
    await inputs.nth(1).fill('short');
    await page.getByRole('button', { name: /^Đổi mật khẩu$/ }).click();
    await expect(page.getByText(/ít nhất 8 ký tự/i)).toBeVisible({ timeout: 3000 });

    await page.getByRole('button', { name: /Hủy/i }).click();
  });

  test('Change password dialog validates mismatch', async ({ authenticatedPage: page }) => {
    const pwdBtn = page.getByRole('button', { name: /^Mật khẩu$/ }).first();
    await expect(pwdBtn).toBeVisible({ timeout: 10000 });
    await pwdBtn.click();

    const inputs = page.locator('[type="password"]');
    await inputs.nth(0).fill('password123');
    await inputs.nth(1).fill('different456');
    await page.getByRole('button', { name: /^Đổi mật khẩu$/ }).click();
    await expect(page.getByText(/không khớp/i)).toBeVisible({ timeout: 3000 });

    await page.getByRole('button', { name: /Hủy/i }).click();
  });
});
