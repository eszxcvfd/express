import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import app from '../../src/index'
import { bootstrap, db } from '../../src/db'
import {
  goodsReceiptItems,
  goodsReceipts,
  importPlanItems,
  importPlans,
  importRequests,
  products,
  purchaseOrderItems,
  purchaseOrders,
  statusHistory,
  storageLocations,
  suppliers,
  users,
  warehouses,
} from '../../src/db/schema'
import { signAccessToken } from '../../src/lib/jwt'
import { redis } from '../../src/lib/redis'

describe('GoodsReceipt Route Integration', { timeout: 60000, hookTimeout: 60000 }, () => {
  const warehouseId = 'wh-gr-001'
  const supplierId = 'sup-gr-001'
  const productId = 'prod-gr-001'
  const locationId = 'loc-gr-001'

  let qualityToken = ''
  let directorToken = ''
  let operatorToken = ''
  let qualityId = ''
  let directorId = ''
  let operatorId = ''

  beforeAll(async () => {
    process.env.NODE_ENV = 'test'
    await bootstrap()
  })

  beforeEach(async () => {
    await db.delete(goodsReceiptItems)
    await db.delete(goodsReceipts)
    await db.delete(statusHistory)
    await db.delete(purchaseOrderItems)
    await db.delete(purchaseOrders)
    await db.delete(importRequests)
    await db.delete(importPlanItems)
    await db.delete(importPlans)
    await db.delete(storageLocations)
    await db.delete(products)
    await db.delete(suppliers)
    await db.delete(warehouses)
    await db.delete(users)

    const [qs] = await db.insert(users).values({ username: 'qsgr', passwordHash: 'hash', fullName: 'QS GR', employeeCode: 'QSGR', role: 'quality_management_staff' }).returning()
    const [dr] = await db.insert(users).values({ username: 'drgr', passwordHash: 'hash', fullName: 'DR GR', employeeCode: 'DRGR', role: 'warehouse_director' }).returning()
    const [op] = await db.insert(users).values({ username: 'opgr', passwordHash: 'hash', fullName: 'OP GR', employeeCode: 'OPGR', role: 'warehouse_operator' }).returning()
    
    qualityId = qs.id
    directorId = dr.id
    operatorId = op.id

    qualityToken = await signAccessToken(qualityId, 'qsgr', 'QS GR', 'quality_management_staff')
    directorToken = await signAccessToken(directorId, 'drgr', 'DR GR', 'warehouse_director')
    operatorToken = await signAccessToken(operatorId, 'opgr', 'OP GR', 'warehouse_operator')

    await redis.set(`session:active:${qualityId}`, '1')
    await redis.set(`session:active:${directorId}`, '1')
    await redis.set(`session:active:${operatorId}`, '1')

    await db.insert(warehouses).values({ id: warehouseId, name: 'Warehouse GR', code: 'WH-GR' })
    await db.insert(suppliers).values({ id: supplierId, name: 'Supplier GR' })
    await db.insert(products).values({ id: productId, name: 'Product GR', sku: 'PGR1', category: 'C1', unit: 'cai', price: 100 })
    await db.insert(storageLocations).values({ id: locationId, warehouseId, code: 'GR-A1', description: 'GR Location', status: 'active' })
  })

  const setupPO = async () => {
    const [plan] = await db.insert(importPlans).values({
      planCode: 'PLAN-GR-001',
      qualityStaffId: qualityId,
      warehouseId,
      expectedDate: new Date(),
      status: 'ACCOUNTING_APPROVED',
    }).returning()

    const [request] = await db.insert(importRequests).values({
      requestCode: 'REQ-GR-001',
      planId: plan.id,
      status: 'WAREHOUSE_DIRECTOR_APPROVED',
    }).returning()

    const [order] = await db.insert(purchaseOrders).values({
      orderCode: 'PO-GR-001',
      requestId: request.id,
      supplierId,
      warehouseId,
      status: 'WAITING_RECEIVING',
    }).returning()

    await db.insert(purchaseOrderItems).values({
      orderId: order.id,
      productId,
      quantity: 10,
      unitPrice: 100,
      subtotal: 1000,
    })

    return order.id
  }

  it('runs full defect resolution workflow', async () => {
    const poId = await setupPO()

    // 1. Start Receiving
    const startRes = await app.request('/api/v1/goods-receipts/start-receiving', {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ purchaseOrderId: poId, warehouseId, receivedAt: new Date().toISOString(), receiverName: 'QC Tester' }),
    })
    expect(startRes.status).toBe(200)
    const receiptId = (await startRes.json()).data.id

    // 2. Record Inspection with DEFECT
    const inspectRes = await app.request(`/api/v1/goods-receipts/${receiptId}/inspect`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        result: 'DEFECT',
        inspectionResult: { exterior: 'damaged', quantityDelivery: 10, quantityPo: 10, quality: 'fail', packaging: 'torn' },
        defectDescription: 'Packages were torn and items exposed to moisture'
      }),
    })
    expect(inspectRes.status).toBe(200)

    // 3. Handle Defect (Escalate)
    const handleRes = await app.request(`/api/v1/goods-receipts/${receiptId}/handle-defect`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}` },
    })
    expect(handleRes.status).toBe(200)

    // 4. Resolve Defect (Accept Goods) by Director
    const resolveRes = await app.request(`/api/v1/goods-receipts/${receiptId}/resolve-defect`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${directorToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resolution: 'Supplier provided discount and replacement for damaged items',
        acceptGoods: true
      }),
    })
    expect(resolveRes.status).toBe(200)
    expect((await resolveRes.json()).data.status).toBe('INSPECTION_PASSED')

    // 5. Sign
    const signRes = await app.request(`/api/v1/goods-receipts/${receiptId}/sign`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}` },
    })
    expect(signRes.status).toBe(200)
  })

  it('returns 403 for unauthorized role calling resolve-defect', async () => {
    const poId = await setupPO()
    const startRes = await app.request('/api/v1/goods-receipts/start-receiving', {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ purchaseOrderId: poId, warehouseId, receivedAt: new Date().toISOString(), receiverName: 'QC Tester' }),
    })
    const receiptId = (await startRes.json()).data.id

    const resolveRes = await app.request(`/api/v1/goods-receipts/${receiptId}/resolve-defect`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ resolution: 'I am not allowed to do this', acceptGoods: true }),
    })
    expect(resolveRes.status).toBe(403)
  })
})
