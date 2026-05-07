import { test, expect } from './fixtures/auth.fixture';
import { seedModules } from './utils/seed';

test.describe('Navigation Smoke', () => {
  test.beforeAll(async ({ request }) => {
    const loginRes = await request.post('http://localhost:3001/api/v1/auth/login', {
      data: { username: 'admin', password: 'admin123' }
    });
    const resBody = await loginRes.json();
    const token = resBody.data.token;
    const count = await seedModules(token);
    console.log(`[SEED] Successfully seeded ${count}/13 modules`);
  });

  test('Sidebar renders 15 module links in Vietnamese', async ({ authenticatedPage: page }) => {
    // Wait for at least one module link to appear in sidebar (modules load async after auth)
    await expect(page.locator('aside').getByText('Quản lý tồn kho')).toBeVisible({ timeout: 15000 });
    
    // Dashboard + at least 13 seeded modules + Settings = at least 15 total a tags in Sidebar
    const navLinks = page.locator('aside nav a, aside div a');
    const linkCount = await navLinks.count();
    expect(linkCount).toBeGreaterThanOrEqual(15);
    
    // Verify specific Vietnamese labels
    await expect(page.locator('aside').getByText('Bảng điều khiển')).toBeVisible();
    await expect(page.locator('aside').getByText('Quản lý tồn kho')).toBeVisible();
    await expect(page.locator('aside').getByText('Cài đặt chung')).toBeVisible();
  });

  test('Active state highlighted', async ({ authenticatedPage: page }) => {
    await page.goto('/dashboard');
    // Ensure sidebar is loaded
    await expect(page.locator('aside').getByText('Bảng điều khiển')).toBeVisible();
    
    const dashboardLink = page.locator('aside nav a').filter({ hasText: 'Bảng điều khiển' });
    await expect(dashboardLink).toHaveClass(/bg-blue-600/);
    
    await page.goto('/modules/inventory');
    await expect(page.locator('aside').getByText('Quản lý tồn kho')).toBeVisible({ timeout: 15000 });
    
    const inventoryLink = page.locator('aside nav a').filter({ hasText: 'Quản lý tồn kho' });
    await expect(inventoryLink).toHaveClass(/bg-blue-600/);
  });
});
