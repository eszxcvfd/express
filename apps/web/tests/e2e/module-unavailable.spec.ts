import { test, expect } from './fixtures/auth.fixture';
import { seedModules } from './utils/seed';

test.describe('Module Unavailable', () => {
  test.beforeAll(async ({ request }) => {
    const loginRes = await request.post('http://localhost:3001/api/v1/auth/login', {
      data: { username: 'admin', password: 'admin123' }
    });
    const resBody = await loginRes.json();
    await seedModules(resBody.data.token);
  });

  test('Accessing a non-existent module shows fallback UI', async ({ authenticatedPage: page }) => {
    // 1. Navigate to a non-existent module slug
    await page.goto('/modules/non-existent-module-slug');
    
    // 2. Verify fallback UI elements in Vietnamese
    // TanStack Query retries 3 times (default) before showing error - need longer timeout
    await expect(page.locator('main').getByText('Không tìm thấy mô-đun')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('main').getByText('Mô-đun bạn đang tìm kiếm không tồn tại hoặc đã bị xóa.')).toBeVisible();
    
    // 3. Verify back button
    const backButton = page.locator('main').getByRole('button', { name: 'Quay lại danh sách' });
    await expect(backButton).toBeVisible();
    
    // 4. Click back button and verify redirect to modules list
    await backButton.click();
    await expect(page).toHaveURL(/\/modules$/);
  });

  test('Accessing a non-existent route shows global fallback', async ({ authenticatedPage: page }) => {
    // 1. Navigate to a completely random path
    await page.goto('/random-path-that-does-not-exist');
    
    // 2. Verify ModuleNotAvailable fallback in main content area
    // Scope to main to avoid matching sidebar disabled module badges
    await expect(page.locator('main').getByText('Tính năng đang được phát triển')).toBeVisible({ timeout: 5000 });
    
    // 3. Verify back button
    const backButton = page.locator('main').getByRole('button', { name: 'Quay lại' });
    await expect(backButton).toBeVisible();
    await backButton.click();
    
    // 4. Should go back - main content should change
    await expect(page.locator('main').getByText('Tính năng đang được phát triển')).not.toBeVisible({ timeout: 5000 });
  });

  test('Accessing a disabled module shows 403 fallback', async ({ authenticatedPage: page, request }) => {
    // 1. Create and then disable a dedicated test module (avoids race with other tests seeding 'inventory')
    const loginRes = await request.post('http://localhost:3001/api/v1/auth/login', {
      data: { username: 'admin', password: 'admin123' }
    });
    const resBody = await loginRes.json();
    const token = resBody.data.token;
    const testSlug = 'e2e-forbidden-test';

    // Create the module (may already exist from prev run - that's ok)
    await request.post('http://localhost:3001/api/v1/modules', {
      data: {
        slug: testSlug,
        displayNameVi: 'Forbidden Test Module',
        routePath: '/forbidden-test',
        navOrder: 99,
        enabled: true,
      },
      headers: { 'Authorization': `Bearer ${token}` }
    });

    // Disable it
    const patchRes = await request.patch(`http://localhost:3001/api/v1/modules/${testSlug}`, {
      data: { enabled: 0 },
      headers: { 'Authorization': `Bearer ${token}` }
    });
    console.log('[TEST] PATCH forbidden-test enabled:0 status:', patchRes.status());

    // 2. Navigate to it
    await page.goto(`/modules/${testSlug}`);

    // 3. Verify Forbidden UI (module.enabled = false triggers forbidden state)
    await expect(page.locator('main').getByText('Không có quyền truy cập')).toBeVisible({ timeout: 10000 });
    await expect(page.locator('main').getByText('Mô-đun này hiện đang tạm dừng hoạt động.')).toBeVisible();

    // 4. Cleanup: re-enable and leave (or could delete, but no delete endpoint)
    await request.patch(`http://localhost:3001/api/v1/modules/${testSlug}`, {
      data: { enabled: 1 },
      headers: { 'Authorization': `Bearer ${token}` }
    });
  });
});
