#!/usr/bin/env tsx
import 'dotenv/config'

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

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function api(token: string | null, method: string, path: string, body?: any) {
  await sleep(200)
  const headers: Record<string, string> = {}
  if (token) headers['Authorization'] = `Bearer ${token}`
  if (body) headers['Content-Type'] = 'application/json'

  const r = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })

  const text = await r.text()
  let d: any
  try {
    d = JSON.parse(text)
  } catch {
    throw new Error(`${method} ${path} failed to parse JSON: ${text}`)
  }

  if (!d.ok) throw new Error(`${method} ${path} failed: ${JSON.stringify(d)}`)
  return d.data
}

async function apiSafe(token: string | null, method: string, path: string, body?: any) {
  try {
    return await api(token, method, path, body)
  } catch (e: any) {
    console.warn(`  [warn] ${method} ${path}: ${e.message}`)
    return null
  }
}

const WAREHOUSES = ['wh-001', 'wh-002', 'wh-003']
const VALID_PAIRS = [
  { s: 'sup-001', p: 'prod-001' },
  { s: 'sup-001', p: 'prod-009' },
  { s: 'sup-001', p: 'prod-010' },
  { s: 'sup-002', p: 'prod-002' },
  { s: 'sup-002', p: 'prod-003' },
  { s: 'sup-002', p: 'prod-004' },
  { s: 'sup-002', p: 'prod-005' },
  { s: 'sup-002', p: 'prod-006' },
  { s: 'sup-003', p: 'prod-007' },
  { s: 'sup-003', p: 'prod-008' },
  { s: 'sup-003', p: 'prod-009' },
  { s: 'sup-004', p: 'prod-012' },
  { s: 'sup-004', p: 'prod-013' },
  { s: 'sup-004', p: 'prod-014' },
  { s: 'sup-004', p: 'prod-015' },
  { s: 'sup-005', p: 'prod-011' },
  { s: 'sup-005', p: 'prod-013' },
]

function toDateStr(d: Date) {
  return d.toISOString().split('T')[0]
}

async function main() {
  console.log('Bat dau tao du lieu demo full workflow...')
  const adminToken = await login('admin', 'admin123')
  console.log('Da dang nhap admin\n')

  const planWarehouses: Record<string, string> = {}
  const requestWarehouses: Record<string, string> = {}
  const orderWarehouses: Record<string, string> = {}

  const today = toDateStr(new Date())

  // Phase 1: 20 Import Plans
  console.log('--- Phase 1: Tao 20 Import Plans ---')
  const plans = []

  for (let i = 0; i < 20; i++) {
    const warehouseId = WAREHOUSES[i % WAREHOUSES.length]
    const pair = VALID_PAIRS[i % VALID_PAIRS.length]

    const data = await api(adminToken, 'POST', '/import-plans', {
      warehouseId,
      expectedDate: today,
      periodNote: `Ke hoach nhap hang demo #${i + 1}`,
      items: [{ productId: pair.p, supplierId: pair.s, quantity: 100 + i, expectedPrice: 20000 + i * 100 }]
    })
    plans.push(data.plan)
    planWarehouses[data.plan.id] = warehouseId
    if (i % 5 === 0) console.log(`  Da tao ${i + 1}/20 ke hoach...`)
  }

  // Phase 2: Submit 15 plans
  console.log('\n--- Phase 2: Submit 15 plans ---')
  for (let i = 0; i < 15; i++) {
    await api(adminToken, 'POST', `/import-plans/${plans[i].id}/submit`, {})
  }
  console.log('  Da submit 15 ke hoach.')

  // Phase 3: Approve 12 → Import Requests
  console.log('\n--- Phase 3: Duyet 12 plans → Import Requests ---')
  const requests = []
  for (let i = 0; i < 12; i++) {
    const data = await api(adminToken, 'POST', `/import-plans/${plans[i].id}/approve`, {})
    requests.push(data.request)
    requestWarehouses[data.request.id] = planWarehouses[plans[i].id]
  }
  console.log('  Da duyet 12 ke hoach.')

  // Phase 4: Approve 10 requests → Purchase Orders
  console.log('\n--- Phase 4: Duyet 10 requests → Purchase Orders ---')
  const orders = []
  for (let i = 0; i < 10; i++) {
    const data = await api(adminToken, 'POST', `/import-requests/${requests[i].id}/approve`, {})
    orders.push(data.order)
    orderWarehouses[data.order.id] = requestWarehouses[requests[i].id]
  }
  console.log('  Da duyet 10 phieu yeu cau.')

  // Phase 4.5: Send POs to suppliers + Record supplier responses
  console.log('\n--- Phase 4.5: Scheduler + NCC xac nhan co hang ---')
  await apiSafe(null, 'POST', '/internal/scheduler/send-purchase-orders', {})

  const receipts: any[] = []
  for (let i = 0; i < 10; i++) {
    const res = await apiSafe(adminToken, 'POST', `/purchase-orders/${orders[i].id}/record-response`, {
      hasStock: true,
      responseNote: 'Dong y giao hang dung han'
    })

    if (res) {
      await sleep(400)
      // Auto-created goods_receipt after supplier confirms → fetch it
      const grRes = await apiSafe(adminToken, 'GET', `/goods-receipts?purchaseOrderId=${orders[i].id}&limit=1`)
      if (grRes?.receipts?.length > 0) {
        receipts.push(grRes.receipts[0])
        console.log(`  PO ${i + 1}: goods_receipt auto-created = ${grRes.receipts[0].id}`)
      } else {
        console.warn(`  PO ${i + 1}: fallback - tao thu cong goods_receipt`)
        const wid = orderWarehouses[orders[i].id]
        const manual = await apiSafe(adminToken, 'POST', '/goods-receipts/start-receiving', {
          purchaseOrderId: orders[i].id,
          warehouseId: wid,
          receivedAt: new Date().toISOString(),
          receiverName: 'He thong thu cong'
        })
        if (manual) receipts.push(manual)
      }
    }
  }

  console.log(`  Tong cong ${receipts.length} goods_receipts.`)

  if (receipts.length < 8) {
    console.warn('  Khong du 8 receipts. Dung lai.')
    return
  }

  // Phase 6: Process receipts through various statuses
  console.log('\n--- Phase 6: Xu ly Goods Receipts ---')

  const commonInspection = {
    exterior: 'Tot',
    quantityDelivery: 100,
    quantityPo: 100,
    quality: 'Dat',
    packaging: 'Nguyen dai nguyen kien'
  }

  // 0: UNDER_INSPECTION (leave as-is)
  console.log('  Receipt 0 → UNDER_INSPECTION (giu nguyen)')

  // 1: INSPECTION_PASSED
  console.log('  Receipt 1 → INSPECTION_PASSED')
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[1].id}/inspect`, {
    result: 'PASS', inspectionResult: commonInspection
  })

  // 2: HAS_DEFECTS
  console.log('  Receipt 2 → HAS_DEFECTS')
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[2].id}/inspect`, {
    result: 'DEFECT',
    inspectionResult: { ...commonInspection, exterior: 'Bi mop', quantityDelivery: 95 },
    defectDescription: 'Kien hang bi mop meo, thieu 5 don vi so voi PO'
  })

  // 3: PROCESSING_WITH_SUPPLIER
  console.log('  Receipt 3 → PROCESSING_WITH_SUPPLIER')
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[3].id}/inspect`, {
    result: 'DEFECT',
    inspectionResult: { ...commonInspection, quality: 'Kem', quantityDelivery: 98 },
    defectDescription: 'Chat luong khong dat yeu cau, hong 2 don vi'
  })
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[3].id}/handle-defect`, {})

  // 4: PENDING_WAREHOUSE_IN
  console.log('  Receipt 4 → PENDING_WAREHOUSE_IN')
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[4].id}/inspect`, {
    result: 'PASS', inspectionResult: commonInspection
  })
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[4].id}/sign`, {})
  const pair4 = VALID_PAIRS[4 % VALID_PAIRS.length]
  const loc4 = `loc-${orderWarehouses[orders[4].id]}-a1-1`
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[4].id}/create-gr`, {
    items: [{ productId: pair4.p, actualQuantity: 100, plannedLocationId: loc4 }],
    packages: [{ productId: pair4.p, quantity: 100, locationId: loc4 }]
  })
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[4].id}/confirm-labels`, {})
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[4].id}/complete-inspection`, {})

  // 5: WAREHOUSING
  console.log('  Receipt 5 → WAREHOUSING')
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[5].id}/inspect`, {
    result: 'PASS', inspectionResult: commonInspection
  })
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[5].id}/sign`, {})
  const pair5 = VALID_PAIRS[5 % VALID_PAIRS.length]
  const loc5 = `loc-${orderWarehouses[orders[5].id]}-b1-1`
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[5].id}/create-gr`, {
    items: [{ productId: pair5.p, actualQuantity: 100, plannedLocationId: loc5 }],
    packages: [{ productId: pair5.p, quantity: 100, locationId: loc5 }]
  })
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[5].id}/confirm-labels`, {})
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[5].id}/complete-inspection`, {})
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[5].id}/start-warehousing`, {})

  // 6: COMPLETED
  console.log('  Receipt 6 → COMPLETED')
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[6].id}/inspect`, {
    result: 'PASS', inspectionResult: commonInspection
  })
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[6].id}/sign`, {})
  const pair6 = VALID_PAIRS[6 % VALID_PAIRS.length]
  const loc6 = `loc-${orderWarehouses[orders[6].id]}-c1-1`
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[6].id}/create-gr`, {
    items: [{ productId: pair6.p, actualQuantity: 100, plannedLocationId: loc6 }],
    packages: [{ productId: pair6.p, quantity: 100, locationId: loc6 }]
  })
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[6].id}/confirm-labels`, {})
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[6].id}/complete-inspection`, {})
  await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[6].id}/start-warehousing`, {})
  const detail = await apiSafe(adminToken, 'GET', `/goods-receipts/${receipts[6].id}`)
  if (detail?.items?.length > 0) {
    await apiSafe(adminToken, 'POST', `/goods-receipts/${receipts[6].id}/confirm-warehouse-in`, {
      itemUpdates: [{ itemId: detail.items[0].id, actualLocationId: loc6 }]
    })
  }

  console.log('\nTao du lieu demo hoan tat!')
  console.log('\nTom tat goods_receipts:')
  console.log(`  0: UNDER_INSPECTION     → ${receipts[0]?.id}`)
  console.log(`  1: INSPECTION_PASSED    → ${receipts[1]?.id}`)
  console.log(`  2: HAS_DEFECTS          → ${receipts[2]?.id}`)
  console.log(`  3: PROCESSING_W_SUPP    → ${receipts[3]?.id}`)
  console.log(`  4: PENDING_WAREHOUSE_IN → ${receipts[4]?.id}`)
  console.log(`  5: WAREHOUSING          → ${receipts[5]?.id}`)
  console.log(`  6: COMPLETED            → ${receipts[6]?.id}`)
}

main().catch(e => {
  console.error('\nLoi:', e.message)
  process.exit(1)
})
