#!/usr/bin/env tsx
/**
 * Seed 15 import workflow records across all stages:
 * - 3 DRAFT plans
 * - 2 PENDING_ACCOUNTING plans
 * - 2 ACCOUNTING_REJECTED plans
 * - 3 ACCOUNTING_APPROVED + PENDING_WAREHOUSE_DIRECTOR requests
 * - 2 WAREHOUSE_DIRECTOR_REJECTED requests
 * - 3 WAREHOUSE_DIRECTOR_APPROVED requests + WAITING_PERIOD purchase orders
 */

const BASE = 'http://localhost:3001/api/v1'

async function login(username: string, password: string): Promise<string> {
  const r = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  const d = await r.json() as any
  if (!d.ok) throw new Error(`Login failed for ${username}: ${JSON.stringify(d)}`)
  return d.data.token
}

async function api(token: string, method: string, path: string, body?: any) {
  const r = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const d = await r.json() as any
  if (!d.ok) throw new Error(`${method} ${path} failed: ${JSON.stringify(d)}`)
  return d.data
}

// Expected dates (future dates for variety)
const DATES = [
  '2026-06-01', '2026-06-10', '2026-06-15', '2026-06-20', '2026-06-25',
  '2026-07-01', '2026-07-05', '2026-07-10', '2026-07-15', '2026-07-20',
  '2026-08-01', '2026-08-10', '2026-08-15', '2026-08-20', '2026-08-25',
]

// sup-001: prod-001, prod-009, prod-010
// sup-002: prod-002, prod-003, prod-004, prod-005, prod-006
// sup-003: prod-007, prod-008, prod-009
// sup-004: prod-012, prod-013, prod-014, prod-015
// sup-005: prod-011, prod-013
const ITEMS_POOL = [
  [{ productId: 'prod-001', supplierId: 'sup-001', quantity: 100, expectedPrice: 18000 }],
  [{ productId: 'prod-009', supplierId: 'sup-001', quantity: 50, expectedPrice: 35000 }],
  [{ productId: 'prod-010', supplierId: 'sup-001', quantity: 30, expectedPrice: 120000 }],
  [{ productId: 'prod-002', supplierId: 'sup-002', quantity: 80, expectedPrice: 45000 }],
  [{ productId: 'prod-003', supplierId: 'sup-002', quantity: 120, expectedPrice: 28000 }, { productId: 'prod-004', supplierId: 'sup-002', quantity: 200, expectedPrice: 22000 }],
  [{ productId: 'prod-005', supplierId: 'sup-002', quantity: 300, expectedPrice: 15000 }],
  [{ productId: 'prod-006', supplierId: 'sup-002', quantity: 60, expectedPrice: 19000 }],
  [{ productId: 'prod-007', supplierId: 'sup-003', quantity: 500, expectedPrice: 8000 }],
  [{ productId: 'prod-008', supplierId: 'sup-003', quantity: 200, expectedPrice: 7500 }, { productId: 'prod-009', supplierId: 'sup-003', quantity: 100, expectedPrice: 35000 }],
  [{ productId: 'prod-009', supplierId: 'sup-003', quantity: 150, expectedPrice: 34000 }],
  [{ productId: 'prod-012', supplierId: 'sup-004', quantity: 200, expectedPrice: 12000 }],
  [{ productId: 'prod-013', supplierId: 'sup-004', quantity: 80, expectedPrice: 25000 }, { productId: 'prod-014', supplierId: 'sup-004', quantity: 100, expectedPrice: 30000 }],
  [{ productId: 'prod-015', supplierId: 'sup-004', quantity: 90, expectedPrice: 28000 }],
  [{ productId: 'prod-011', supplierId: 'sup-005', quantity: 50, expectedPrice: 80000 }],
  [{ productId: 'prod-013', supplierId: 'sup-005', quantity: 70, expectedPrice: 24000 }, { productId: 'prod-001', supplierId: 'sup-001', quantity: 60, expectedPrice: 17500 }],
]

const WAREHOUSES = ['wh-001', 'wh-002', 'wh-003']
const NOTES = [
  'Bổ sung hàng tồn kho tháng 6',
  'Nhập hàng theo kế hoạch quý 3',
  'Đáp ứng nhu cầu mùa lễ',
  'Hàng thiếu hụt cần bổ sung gấp',
  'Kế hoạch nhập hàng định kỳ',
  'Tăng cường dự trữ cuối quý',
  'Nhập hàng theo đơn đặt sẵn',
  undefined,
]

async function main() {
  console.log('Đang đăng nhập...')
  const adminToken = await login('admin', 'admin123')
  console.log('✓ admin đã đăng nhập\n')

  const createdPlans: { id: string; planCode: string }[] = []

  console.log('=== Tạo 15 kế hoạch nhập hàng ===')
  for (let i = 0; i < 15; i++) {
    const data = await api(adminToken, 'POST', '/import-plans', {
      warehouseId: WAREHOUSES[i % WAREHOUSES.length],
      expectedDate: DATES[i],
      periodNote: NOTES[i % NOTES.length],
      items: ITEMS_POOL[i],
    })
    createdPlans.push({ id: data.plan.id, planCode: data.plan.planCode })
    console.log(`  [${i + 1}/15] Tạo kế hoạch ${data.plan.planCode} - DRAFT`)
  }

  console.log('\n=== Submit 12 kế hoạch (để lại 3 DRAFT) ===')
  for (let i = 0; i < 12; i++) {
    await api(adminToken, 'POST', `/import-plans/${createdPlans[i].id}/submit`, {})
    console.log(`  Submit ${createdPlans[i].planCode} → PENDING_ACCOUNTING`)
  }

  console.log('\n=== Từ chối 2 kế hoạch (index 10, 11) ===')
  const rejectReasons = [
    'Đơn giá dự kiến không phù hợp với thị trường hiện tại, cần xem xét lại',
    'Số lượng nhập quá lớn so với nhu cầu thực tế của kho trong tháng',
  ]
  for (let i = 10; i < 12; i++) {
    await api(adminToken, 'POST', `/import-plans/${createdPlans[i].id}/reject`, {
      reason: rejectReasons[i - 10],
    })
    console.log(`  Từ chối ${createdPlans[i].planCode} → ACCOUNTING_REJECTED`)
  }

  console.log('\n=== Duyệt 8 kế hoạch (index 2-9) → tạo phiếu yêu cầu ===')
  const createdRequests: { id: string; requestCode: string }[] = []
  for (let i = 2; i < 10; i++) {
    const data = await api(adminToken, 'POST', `/import-plans/${createdPlans[i].id}/approve`, {})
    createdRequests.push({ id: data.request.id, requestCode: data.request.requestCode })
    console.log(`  Duyệt ${createdPlans[i].planCode} → ACCOUNTING_APPROVED, tạo ${data.request.requestCode}`)
  }

  console.log('\n=== Từ chối 2 phiếu yêu cầu (index 6, 7) ===')
  const reqRejectReasons = [
    'Kho hiện tại chưa có đủ không gian để nhận hàng, cần hoãn lại',
    'Nhà cung cấp đang trong thời gian nghỉ lễ, chưa thể xác nhận đơn hàng',
  ]
  for (let i = 6; i < 8; i++) {
    await api(adminToken, 'POST', `/import-requests/${createdRequests[i].id}/reject`, {
      reason: reqRejectReasons[i - 6],
    })
    console.log(`  Từ chối ${createdRequests[i].requestCode} → WAREHOUSE_DIRECTOR_REJECTED`)
  }

  console.log('\n=== Duyệt 3 phiếu yêu cầu (index 0, 1, 2) → tạo đơn mua hàng ===')
  for (let i = 0; i < 3; i++) {
    const data = await api(adminToken, 'POST', `/import-requests/${createdRequests[i].id}/approve`, {})
    console.log(`  Duyệt ${createdRequests[i].requestCode} → WAREHOUSE_DIRECTOR_APPROVED, tạo ${data.order?.orderCode ?? '(PO)'}`)
  }

  console.log('\n=== Tóm tắt dữ liệu đã tạo ===')
  console.log('Import Plans:')
  console.log('  DRAFT:                   3 (kế hoạch 1, 2, 13-15 chưa submit)')

  // Note: plans 0,1 are PENDING_ACCOUNTING, 10,11 are REJECTED, 2-9 are APPROVED
  console.log('  PENDING_ACCOUNTING:      2 (kế hoạch 1-2)')
  console.log('  ACCOUNTING_REJECTED:     2 (kế hoạch 11-12)')
  console.log('  ACCOUNTING_APPROVED:     8 (kế hoạch 3-10)')
  console.log('\nImport Requests:')
  console.log('  PENDING_WAREHOUSE_DIRECTOR: 3 (phiếu 4-6)')
  console.log('  WAREHOUSE_DIRECTOR_REJECTED: 2 (phiếu 7-8)')
  console.log('  WAREHOUSE_DIRECTOR_APPROVED: 3 (phiếu 1-3)')
  console.log('\nPurchase Orders:')
  console.log('  WAITING_PERIOD:          3 (từ phiếu 1-3)')
  console.log('\n✅ Seed hoàn tất!')
}

main().catch((e) => {
  console.error('❌ Lỗi:', e.message)
  process.exit(1)
})
