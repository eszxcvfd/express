import { test, expect } from './fixtures/auth.fixture';
import { seedModules } from './utils/seed';

test.describe('Module CRUD', () => {
  test.beforeAll(async ({ request }) => {
    const loginRes = await request.post('http://localhost:3001/api/v1/auth/login', {
      data: { username: 'admin', password: 'admin123' }
    });
    const resBody = await loginRes.json();
    await seedModules(resBody.data.token);
  });
  test('Creates a new module via modal form and verifies it in list', async ({ authenticatedPage: page }) => {
    await page.goto('/modules');
    
    // Use unique slug to avoid conflicts with previous test runs
    const uniqueSlug = `e2e-create-${Date.now()}`;
    
    // 1. Click "Thêm mới"
    await page.getByRole('button', { name: 'Thêm mới' }).click();
    
    // 2. Fill form
    await page.locator('#slug').fill(uniqueSlug);
    await page.locator('#displayNameVi').fill('Mô-đun Kiểm thử E2E');
    await page.locator('#routePath').fill('/e2e-test');
    await page.locator('#navOrder').fill('99');
    
    // 3. Save
    await page.getByRole('button', { name: /^Lưu|Đang lưu/ }).click();
    
    // 4. Verify success toast and data in list
    // Use specific toast class to avoid ARIA live region strict mode violation
    await expect(page.locator('.text-sm.opacity-90').filter({ hasText: 'Tạo module thành công' }).first()).toBeVisible({ timeout: 10000 });
    // Module appears in both sidebar and table - scope to main content
    await expect(page.locator('main').getByText('Mô-đun Kiểm thử E2E').first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator('main').getByText(uniqueSlug)).toBeVisible();
  });

  test('Slug duplicate validation in Vietnamese', async ({ authenticatedPage: page }) => {
    // Ensure 'inventory' exists (seeded in navigation smoke)
    await page.goto('/modules');
    
    await page.getByRole('button', { name: 'Thêm mới' }).click();
    
    // Fill with existing slug
    await page.locator('#slug').fill('inventory');
    await page.locator('#displayNameVi').fill('Duplicate Inventory');
    await page.locator('#routePath').fill('/inv-dup');
    
    await page.getByRole('button', { name: /^Lưu|Đang lưu/ }).click();
    
    // Backend returns 409 with message "Mã mô-đun đã tồn tại" as toast
    await expect(page.getByText('Mã mô-đun đã tồn tại').first()).toBeVisible({ timeout: 5000 });
  });
});
