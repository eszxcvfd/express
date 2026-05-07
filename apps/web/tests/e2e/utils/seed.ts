import { request, expect } from '@playwright/test';

export async function seedModules(token: string) {
  const req = await request.newContext();
  const modules = [
    { slug: 'inventory', displayNameVi: 'Quản lý tồn kho', routePath: '/modules/inventory', navOrder: 1, enabled: 1 },
    { slug: 'orders', displayNameVi: 'Quản lý đơn hàng', routePath: '/modules/orders', navOrder: 2, enabled: 1 },
    { slug: 'shipping', displayNameVi: 'Vận chuyển', routePath: '/modules/shipping', navOrder: 3, enabled: 1 },
    { slug: 'receiving', displayNameVi: 'Nhập kho', routePath: '/modules/receiving', navOrder: 4, enabled: 1 },
    { slug: 'locations', displayNameVi: 'Quản lý vị trí', routePath: '/modules/locations', navOrder: 5, enabled: 1 },
    { slug: 'users', displayNameVi: 'Người dùng & Phân quyền', routePath: '/modules/users', navOrder: 6, enabled: 1 },
    { slug: 'reports', displayNameVi: 'Báo cáo', routePath: '/modules/reports', navOrder: 7, enabled: 1 },
    { slug: 'audit-logs', displayNameVi: 'Nhật ký hệ thống', routePath: '/modules/audit-logs', navOrder: 8, enabled: 1 },
    { slug: 'customers', displayNameVi: 'Khách hàng', routePath: '/modules/customers', navOrder: 9, enabled: 1 },
    { slug: 'suppliers', displayNameVi: 'Nhà cung cấp', routePath: '/modules/suppliers', navOrder: 10, enabled: 1 },
    { slug: 'products', displayNameVi: 'Sản phẩm', routePath: '/modules/products', navOrder: 11, enabled: 1 },
    { slug: 'accounts', displayNameVi: 'Tài khoản nhân viên', routePath: '/modules/accounts', navOrder: 12, enabled: 1 },
    { slug: 'system-config', displayNameVi: 'Cấu hình hệ thống', routePath: '/modules/system-config', navOrder: 13, enabled: 1 },
  ];

  let successCount = 0;
  for (const m of modules) {
    const res = await req.post('http://localhost:3001/api/v1/modules', { 
      data: m,
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (res.ok()) {
      successCount++;
    } else if (res.status() === 409) {
      // Module exists - PATCH to ensure it's enabled and up-to-date
      const patchRes = await req.patch(`http://localhost:3001/api/v1/modules/${m.slug}`, {
        data: { enabled: 1, displayNameVi: m.displayNameVi, routePath: m.routePath, navOrder: m.navOrder },
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (patchRes.ok()) successCount++;
    } else {
      const body = await res.text();
      console.log(`[SEED] Failed to seed ${m.slug}: Status ${res.status()}, Body: ${body}`);
    }
  }
  return successCount;
}
