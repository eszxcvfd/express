import { test as base, expect, request } from '@playwright/test';
import { seedModules } from '../utils/seed';

export const test = base.extend({
  /**
   * Page fixture that is automatically authenticated by logging in via API
   * and setting the accessToken in sessionStorage (Zustand persist state).
   */
  authenticatedPage: async ({ page }, use) => {
    page.on('console', msg => console.log('BROWSER:', msg.text()));
    
    // 0. Seed modules first to ensure sidebar is populated
    const req = await request.newContext();
    const loginRes = await req.post('http://localhost:3001/api/v1/auth/login', {
      data: { username: 'admin', password: 'admin123' }
    });
    const resBody = await loginRes.json();
    if (resBody.data?.token) {
      await seedModules(resBody.data.token);
    }

    // 1. Navigate to login page
    await page.goto('/dang-nhap');
    
    // 2. Fill login form
    await page.fill('input[type="text"]', 'admin');
    await page.fill('input[type="password"]', 'admin123');
    await page.getByRole('button', { name: /^Đăng nhập$/ }).click();

    // 3. Wait for redirect to dashboard
    await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });
    
    await use(page);
  },
});

export { expect };
