import { test, expect } from './fixtures/auth.fixture';
import { seedModules } from './utils/seed';

test.describe('Keyboard Navigation (SC-009)', () => {
  test.beforeAll(async ({ request }) => {
    const loginRes = await request.post('http://localhost:3001/api/v1/auth/login', {
      data: { username: 'admin', password: 'admin123' }
    });
    const resBody = await loginRes.json();
    await seedModules(resBody.data.token);
  });
  test('User can navigate the entire application using keyboard only', async ({ authenticatedPage: page }) => {
    // 1. Start at Dashboard
    await page.goto('/dashboard');
    await expect(page.locator('aside').getByText('Bảng điều khiển')).toBeVisible({ timeout: 15000 });

    // 2. Tab through page to find Dashboard link in sidebar
    // Order: TopBar elements (notification bell, profile) → sidebar toggle → Dashboard navlink
    let isFocused = false;
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      const focusedElementText = await page.evaluate(() => document.activeElement?.textContent?.trim());
      if (focusedElementText?.includes('Bảng điều khiển')) {
        isFocused = true;
        break;
      }
    }
    expect(isFocused).toBe(true);

    // 3. Navigate to modules list via URL
    await page.goto('/modules');
    await expect(page.locator('main h1').first()).toBeVisible({ timeout: 10000 });

    // 4. Tab into DataTable and reach "Thêm mới" button
    // Note: sidebar has variable number of links, so use a large tab limit
    isFocused = false;
    for (let i = 0; i < 120; i++) {
      await page.keyboard.press('Tab');
      const focusedElementText = await page.evaluate(() => document.activeElement?.textContent?.trim());
      if (focusedElementText?.includes('Thêm mới')) {
        isFocused = true;
        break;
      }
    }
    expect(isFocused).toBe(true);

    // 5. Press Enter to open Create Modal
    await page.keyboard.press('Enter');
    const modal = page.getByRole('dialog');
    await expect(modal).toBeVisible();
    await expect(modal.getByText('Thêm mô-đun mới')).toBeVisible();

    // Wait for dialog animation and focus trap to activate
    await page.waitForTimeout(300);

    // 6. Tab through form fields
    // Radix Dialog auto-focuses the first input (slug) - no Tab needed
    const slugInput = modal.locator('input#slug');
    await expect(slugInput).toBeFocused();
    const uniqueSlug = `keyboard-${Date.now()}`;
    await slugInput.fill(uniqueSlug);

    // Tab to Display Name (VN)
    await page.keyboard.press('Tab');
    const nameInput = modal.locator('input#displayNameVi');
    await expect(nameInput).toBeFocused();
    await nameInput.fill('Keyboard Nav Test');

    // Tab to Route Path
    await page.keyboard.press('Tab');
    const routeInput = modal.locator('input#routePath');
    await expect(routeInput).toBeFocused();
    await routeInput.fill('/keyboard-test');

    // Tab to Nav Order
    await page.keyboard.press('Tab');
    const orderInput = modal.locator('input#navOrder');
    await expect(orderInput).toBeFocused();
    await orderInput.fill('99');

    // Tab to Enabled toggle (Radix Switch)
    await page.keyboard.press('Tab');
    const enabledSwitch = modal.locator('button[role="switch"]');
    await expect(enabledSwitch).toBeFocused();

    // Tab to Cancel, then Save
    await page.keyboard.press('Tab'); // Hủy
    await page.keyboard.press('Tab'); // Lưu
    const saveButton = modal.getByRole('button', { name: /^Lưu|Đang lưu/ });
    await expect(saveButton).toBeFocused();

    // 7. Press Enter to submit
    await page.keyboard.press('Enter');

    // 8. Verify success toast and modal closed
    await expect(page.locator('.text-sm.opacity-90').filter({ hasText: 'Tạo module thành công' }).first()).toBeVisible({ timeout: 10000 });
    await expect(modal).not.toBeVisible();
  });
});
