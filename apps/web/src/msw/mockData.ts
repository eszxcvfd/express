export const mockModules = [
  {
    id: '00000000-0000-0000-0000-000000000001',
    slug: 'dashboard',
    displayNameVi: 'Bảng điều khiển',
    navOrder: 1,
    enabled: true,
    routePath: '/dashboard',
    createdAt: new Date().toISOString(),
  },
  {
    id: '00000000-0000-0000-0000-000000000002',
    slug: 'modules',
    displayNameVi: 'Cấu hình hệ thống',
    navOrder: 2,
    enabled: true,
    routePath: '/modules',
    createdAt: new Date().toISOString(),
  },
  {
    id: '00000000-0000-0000-0000-000000000003',
    slug: 'inventory',
    displayNameVi: 'Quản lý tồn kho',
    navOrder: 3,
    enabled: false,
    routePath: '/modules/inventory',
    createdAt: new Date().toISOString(),
  },
];

export const mockStatuses = [
  { id: 's1', code: 'ACTIVE', name: 'Đang hoạt động', type: 'module' },
  { id: 's2', code: 'INACTIVE', name: 'Ngừng hoạt động', type: 'module' },
];

export const mockNotifications = [
  {
    id: '00000000-0000-0000-0000-000000000101',
    title: 'Hệ thống',
    message: 'Hệ thống đã sẵn sàng',
    severity: 'info',
    isRead: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: '00000000-0000-0000-0000-000000000102',
    title: 'Thành công',
    message: 'Cập nhật module thành công',
    severity: 'success',
    isRead: false,
    createdAt: new Date().toISOString(),
  },
  {
    id: '00000000-0000-0000-0000-000000000103',
    title: 'Cảnh báo',
    message: 'Dung lượng kho sắp đầy',
    severity: 'warning',
    isRead: false,
    createdAt: new Date().toISOString(),
  },
];
