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
  await sleep(200) // 200ms delay between any API calls
  const headers: Record<string, string> = {}
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }
  if (body) {
    headers['Content-Type'] = 'application/json'
  }
  
  const r = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  
  const text = await r.text()
  let d: any
  try {
    d = JSON.parse(text)
  } catch (e) {
    throw new Error(`${method} ${path} failed to parse JSON: ${text}`)
  }

  if (!d.ok) throw new Error(`${method} ${path} failed: ${JSON.stringify(d)}`)
  return d.data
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

async function main() {
  console.log('🚀 Bắt đầu tạo dữ liệu demo full workflow...')
  const adminToken = await login('admin', 'admin123')
  console.log('✓ Đã đăng nhập admin\n')

  const planWarehouses: Record<string, string> = {}
  const requestWarehouses: Record<string, string> = {}
  const orderWarehouses: Record<string, string> = {}

  // Phase 1: Tạo 20 kế hoạch nhập hàng (Import Plans)
  console.log('--- Phase 1: Tạo 20 Import Plans ---')
  const plans = []
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
  
  for (let i = 0; i < 20; i++) {
    const warehouseId = WAREHOUSES[i % WAREHOUSES.length]
    const pair = VALID_PAIRS[i % VALID_PAIRS.length]
    
    const data = await api(adminToken, 'POST', '/import-plans', {
      warehouseId,
      expectedDate: yesterday,
      periodNote: `Kế hoạch nhập hàng demo #${i + 1}`,
      items: [
        { productId: pair.p, supplierId: pair.s, quantity: 100 + i, expectedPrice: 20000 + i * 100 }
      ]
    })
    plans.push(data.plan)
    planWarehouses[data.plan.id] = warehouseId
    if (i % 5 === 0) console.log(`  Đã tạo ${i + 1}/20 kế hoạch...`)
  }

  // Phase 2: Submit 15 kế hoạch (5 để lại DRAFT)
  console.log('\n--- Phase 2: Submit 15 plans ---')
  for (let i = 0; i < 15; i++) {
    await api(adminToken, 'POST', `/import-plans/${plans[i].id}/submit`, {})
  }
  console.log('  ✓ Đã submit 15 kế hoạch.')

  // Phase 3: Duyệt 12 kế hoạch (3 để lại PENDING_ACCOUNTING)
  console.log('\n--- Phase 3: Duyệt 12 plans → tạo Import Requests ---')
  const requests = []
  for (let i = 0; i < 12; i++) {
    const data = await api(adminToken, 'POST', `/import-plans/${plans[i].id}/approve`, {})
    requests.push(data.request)
    requestWarehouses[data.request.id] = planWarehouses[plans[i].id]
  }
  console.log('  ✓ Đã duyệt 12 kế hoạch.')

  // Phase 4: Duyệt 10 phiếu yêu cầu → tạo Purchase Orders
  console.log('\n--- Phase 4: Duyệt 10 requests → tạo Purchase Orders ---')
  const orders = []
  for (let i = 0; i < 10; i++) {
    const data = await api(adminToken, 'POST', `/import-requests/${requests[i].id}/approve`, {})
    // data is { request, order } now because of my recent fix
    orders.push(data.order)
    orderWarehouses[data.order.id] = requestWarehouses[requests[i].id]
  }
  console.log('  ✓ Đã duyệt 10 phiếu yêu cầu.')

  // Phase 4.5: Trigger Scheduler & Record Responses
  console.log('\n--- Phase 4.5: Trigger Scheduler & Record Responses ---')
  console.log('  Đang gửi đơn hàng cho nhà cung cấp (Scheduler)...')
  await api(null, 'POST', '/internal/scheduler/send-purchase-orders', {})
  
  console.log('  Đang ghi nhận phản hồi từ nhà cung cấp...')
  for (let i = 0; i < 10; i++) {
    await api(adminToken, 'POST', `/purchase-orders/${orders[i].id}/record-response`, {
      hasStock: true,
      responseNote: 'Đồng ý giao hàng đúng hạn'
    })
  }

  // Phase 5: Bắt đầu nhận hàng cho 8 đơn hàng (2 để lại SUPPLIER_CONFIRMED_AVAILABLE)
  console.log('\n--- Phase 5: Bắt đầu nhận hàng cho 8 POs → tạo Goods Receipts ---')
  const receipts = []
  for (let i = 0; i < 8; i++) {
    const poId = orders[i].id
    const warehouseId = orderWarehouses[poId]
    console.log(`  Bắt đầu nhận hàng cho PO ${poId} tại kho ${warehouseId}...`)
    const data = await api(adminToken, 'POST', '/goods-receipts/start-receiving', {
      purchaseOrderId: poId,
      warehouseId: warehouseId,
      receivedAt: new Date().toISOString(),
      receiverName: 'Nguyễn Văn Nhập'
    })
    receipts.push(data)
  }
  console.log('  ✓ Đã tạo 8 phiếu nhập kho.')

  // Phase 6: Xử lý Goods Receipts qua các trạng thái
  console.log('\n--- Phase 6: Xử lý Goods Receipts qua các trạng thái ---')
  
  const commonInspection = {
    exterior: 'Tốt',
    quantityDelivery: 100,
    quantityPo: 100,
    quality: 'Đạt',
    packaging: 'Nguyên đai nguyên kiện'
  }

  // 1. Receipt 0: Để ở UNDER_INSPECTION
  
  // 2. Receipt 1: Sang INSPECTION_PASSED
  console.log('  Receipt 1 → INSPECTION_PASSED')
  await api(adminToken, 'POST', `/goods-receipts/${receipts[1].id}/inspect`, {
    result: 'PASS',
    inspectionResult: commonInspection
  })

  // 3. Receipt 2: Sang HAS_DEFECTS
  console.log('  Receipt 2 → HAS_DEFECTS')
  await api(adminToken, 'POST', `/goods-receipts/${receipts[2].id}/inspect`, {
    result: 'DEFECT',
    inspectionResult: { ...commonInspection, exterior: 'Bị móp', quantityDelivery: 95 },
    defectDescription: 'Kiện hàng bị móp méo, thiếu 5 đơn vị so với PO'
  })

  // 4. Receipt 3: Sang PROCESSING_WITH_SUPPLIER
  console.log('  Receipt 3 → PROCESSING_WITH_SUPPLIER')
  await api(adminToken, 'POST', `/goods-receipts/${receipts[3].id}/inspect`, {
    result: 'DEFECT',
    inspectionResult: { ...commonInspection, quality: 'Kém', quantityDelivery: 98 },
    defectDescription: 'Chất lượng không đạt yêu cầu, hỏng 2 đơn vị'
  })
  await api(adminToken, 'POST', `/goods-receipts/${receipts[3].id}/handle-defect`, {})

  // 5. Receipt 4: PENDING_WAREHOUSE_IN
  console.log('  Receipt 4 → PENDING_WAREHOUSE_IN')
  await api(adminToken, 'POST', `/goods-receipts/${receipts[4].id}/inspect`, {
    result: 'PASS',
    inspectionResult: commonInspection
  })
  await api(adminToken, 'POST', `/goods-receipts/${receipts[4].id}/sign`, {})
  
  const pair4 = VALID_PAIRS[4 % VALID_PAIRS.length]
  const loc4 = `loc-${orderWarehouses[orders[4].id]}-a1-1`
  await api(adminToken, 'POST', `/goods-receipts/${receipts[4].id}/create-gr`, {
    items: [{ 
      productId: pair4.p, 
      actualQuantity: 100, 
      plannedLocationId: loc4
    }],
    packages: [{
      productId: pair4.p,
      quantity: 100,
      locationId: loc4
    }]
  })
  await api(adminToken, 'POST', `/goods-receipts/${receipts[4].id}/confirm-labels`, {})
  await api(adminToken, 'POST', `/goods-receipts/${receipts[4].id}/complete-inspection`, {})

  // 6. Receipt 5: WAREHOUSING
  console.log('  Receipt 5 → WAREHOUSING')
  await api(adminToken, 'POST', `/goods-receipts/${receipts[5].id}/inspect`, {
    result: 'PASS',
    inspectionResult: commonInspection
  })
  await api(adminToken, 'POST', `/goods-receipts/${receipts[5].id}/sign`, {})
  
  const pair5 = VALID_PAIRS[5 % VALID_PAIRS.length]
  const loc5 = `loc-${orderWarehouses[orders[5].id]}-b1-1`
  await api(adminToken, 'POST', `/goods-receipts/${receipts[5].id}/create-gr`, {
    items: [{ 
      productId: pair5.p, 
      actualQuantity: 100, 
      plannedLocationId: loc5
    }],
    packages: [{
      productId: pair5.p,
      quantity: 100,
      locationId: loc5
    }]
  })
  await api(adminToken, 'POST', `/goods-receipts/${receipts[5].id}/confirm-labels`, {})
  await api(adminToken, 'POST', `/goods-receipts/${receipts[5].id}/complete-inspection`, {})
  await api(adminToken, 'POST', `/goods-receipts/${receipts[5].id}/start-warehousing`, {})

  // 7. Receipt 6: COMPLETED
  console.log('  Receipt 6 → COMPLETED')
  await api(adminToken, 'POST', `/goods-receipts/${receipts[6].id}/inspect`, {
    result: 'PASS',
    inspectionResult: commonInspection
  })
  await api(adminToken, 'POST', `/goods-receipts/${receipts[6].id}/sign`, {})
  
  const pair6 = VALID_PAIRS[6 % VALID_PAIRS.length]
  const loc6 = `loc-${orderWarehouses[orders[6].id]}-c1-1`
  await api(adminToken, 'POST', `/goods-receipts/${receipts[6].id}/create-gr`, {
    items: [{ 
      productId: pair6.p, 
      actualQuantity: 100, 
      plannedLocationId: loc6
    }],
    packages: [{
      productId: pair6.p,
      quantity: 100,
      locationId: loc6
    }]
  })
  await api(adminToken, 'POST', `/goods-receipts/${receipts[6].id}/confirm-labels`, {})
  await api(adminToken, 'POST', `/goods-receipts/${receipts[6].id}/complete-inspection`, {})
  await api(adminToken, 'POST', `/goods-receipts/${receipts[6].id}/start-warehousing`, {})
  
  const detail = await api(adminToken, 'GET', `/goods-receipts/${receipts[6].id}`)
  await api(adminToken, 'POST', `/goods-receipts/${receipts[6].id}/confirm-warehouse-in`, {
    itemUpdates: [{ 
      itemId: detail.items[0].id, 
      actualLocationId: loc6
    }]
  })

  console.log('\n✅ Tạo dữ liệu demo hoàn tất!')
}

main().catch(e => {
  console.error('\n❌ Lỗi:', e.message)
  process.exit(1)
})
