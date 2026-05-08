import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import app from '../../src/index'
import { bootstrap, db } from '../../src/db'
import {
  goodsReceiptItems,
  goodsReceipts,
  importPlanItems,
  importPlans,
  importRequests,
  inventory,
  inventoryLocations,
  inventoryMovements,
  packages,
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

describe('Goods Receipts Route Integration', { timeout: 60000, hookTimeout: 60000 }, () => {
  const warehouseId = 'wh-gr-001'
  const supplierId = 'sup-gr-001'
  const productId = 'prod-gr-001'
  const productId2 = 'prod-gr-002'
  const plannedLocationId = 'loc-gr-plan'
  const actualLocationId = 'loc-gr-actual'

  let qualityToken = ''
  let directorToken = ''
  let operatorToken = ''
  let accountingToken = ''
  let qualityId = ''
  let directorId = ''
  let operatorId = ''
  let accountingId = ''

  beforeAll(async () => {
    process.env.NODE_ENV = 'test'
    await bootstrap()
  })

  async function createPurchaseOrder(orderCode: string) {
    const [plan] = await db.insert(importPlans).values({
      planCode: `PLAN-${orderCode}`,
      qualityStaffId: qualityId,
      warehouseId,
      expectedDate: new Date(),
      status: 'ACCOUNTING_APPROVED',
    }).returning()

    const [request] = await db.insert(importRequests).values({
      requestCode: `REQ-${orderCode}`,
      planId: plan.id,
      status: 'WAREHOUSE_DIRECTOR_APPROVED',
    }).returning()

    const [order] = await db.insert(purchaseOrders).values({
      orderCode,
      requestId: request.id,
      supplierId,
      warehouseId,
      status: 'WAITING_RECEIVING',
    }).returning()

    await db.insert(purchaseOrderItems).values([
      { orderId: order.id, productId, quantity: 5, unitPrice: 100, subtotal: 500 },
      { orderId: order.id, productId: productId2, quantity: 4, unitPrice: 200, subtotal: 800 },
    ])

    return order
  }

  beforeEach(async () => {
    await db.delete(inventoryMovements)
    await db.delete(inventoryLocations)
    await db.delete(inventory)
    await db.delete(packages)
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

    const [qs] = await db.insert(users).values({ username: 'qs', passwordHash: 'hash', fullName: 'QS', employeeCode: 'QS001', role: 'quality_management_staff' }).returning()
    const [wd] = await db.insert(users).values({ username: 'wd', passwordHash: 'hash', fullName: 'WD', employeeCode: 'WD001', role: 'warehouse_director' }).returning()
    const [op] = await db.insert(users).values({ username: 'op', passwordHash: 'hash', fullName: 'OP', employeeCode: 'OP001', role: 'warehouse_operator' }).returning()
    const [as] = await db.insert(users).values({ username: 'as', passwordHash: 'hash', fullName: 'AS', employeeCode: 'AS001', role: 'accounting_staff' }).returning()

    qualityId = qs.id
    directorId = wd.id
    operatorId = op.id
    accountingId = as.id

    qualityToken = await signAccessToken(qualityId, 'qs', 'QS', 'quality_management_staff')
    directorToken = await signAccessToken(directorId, 'wd', 'WD', 'warehouse_director')
    operatorToken = await signAccessToken(operatorId, 'op', 'OP', 'warehouse_operator')
    accountingToken = await signAccessToken(accountingId, 'as', 'AS', 'accounting_staff')

    await redis.set(`session:active:${qualityId}`, '1')
    await redis.set(`session:active:${directorId}`, '1')
    await redis.set(`session:active:${operatorId}`, '1')
    await redis.set(`session:active:${accountingId}`, '1')

    await db.insert(warehouses).values({ id: warehouseId, name: 'Warehouse', code: 'WH-GR' })
    await db.insert(suppliers).values({ id: supplierId, name: 'Supplier GR' })
    await db.insert(products).values([
      { id: productId, name: 'Product 1', sku: 'SKU-1', category: 'C1', unit: 'cai', price: 100 },
      { id: productId2, name: 'Product 2', sku: 'SKU-2', category: 'C2', unit: 'cai', price: 200 },
    ])
    await db.insert(storageLocations).values([
      { id: plannedLocationId, warehouseId, code: 'A1', description: 'Plan slot', status: 'active' },
      { id: actualLocationId, warehouseId, code: 'B1', description: 'Actual slot', status: 'active' },
    ])
  })

  it('covers US1-US6 happy path + edge cases + RBAC checks', async () => {
    const po = await createPurchaseOrder('PO-GR-001')

    const startRes = await app.request('/api/v1/goods-receipts/start-receiving', {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ purchaseOrderId: po.id, warehouseId, receivedAt: new Date().toISOString(), receiverName: 'Nhan vien A' }),
    })
    expect(startRes.status).toBe(200)
    const startBody = await startRes.json()
    const receiptId = startBody.data.id as string
    expect(startBody.data.status).toBe('UNDER_INSPECTION')

    const duplicateRes = await app.request('/api/v1/goods-receipts/start-receiving', {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ purchaseOrderId: po.id, warehouseId, receivedAt: new Date().toISOString(), receiverName: 'Nhan vien B' }),
    })
    expect(duplicateRes.status).toBe(409)

    const passRes = await app.request(`/api/v1/goods-receipts/${receiptId}/inspect`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ result: 'PASS', inspectionResult: { exterior: 'ok', quantityDelivery: 5, quantityPo: 5, quality: 'ok', packaging: 'ok' } }),
    })
    expect(passRes.status).toBe(200)
    expect((await passRes.json()).data.status).toBe('INSPECTION_PASSED')

    const signRes = await app.request(`/api/v1/goods-receipts/${receiptId}/sign`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}` },
    })
    expect(signRes.status).toBe(200)

    const createWarningRes = await app.request(`/api/v1/goods-receipts/${receiptId}/create-gr`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [
          { productId, actualQuantity: 7, plannedLocationId },
          { productId: productId2, actualQuantity: 4, plannedLocationId },
        ],
        packages: [
          { productId, quantity: 7, locationId: plannedLocationId },
          { productId: productId2, quantity: 4, locationId: plannedLocationId },
        ],
      }),
    })
    expect(createWarningRes.status).toBe(200)
    expect((await createWarningRes.json()).data.warnings).toContain('QUANTITY_EXCEEDS_PO')

    const createForceRes = await app.request(`/api/v1/goods-receipts/${receiptId}/create-gr?force=true`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [
          { productId, actualQuantity: 7, plannedLocationId },
          { productId: productId2, actualQuantity: 4, plannedLocationId },
        ],
        packages: [
          { productId, quantity: 7, locationId: plannedLocationId },
          { productId: productId2, quantity: 4, locationId: plannedLocationId },
        ],
      }),
    })
    expect(createForceRes.status).toBe(200)
    expect((await createForceRes.json()).data.status).toBe('GR_CREATED')

    const labelsRes = await app.request(`/api/v1/goods-receipts/${receiptId}/labels`, {
      headers: { Authorization: `Bearer ${qualityToken}` },
    })
    expect(labelsRes.status).toBe(200)
    expect((await labelsRes.json()).data.packages.length).toBeGreaterThan(0)

    const confirmLabelsRes = await app.request(`/api/v1/goods-receipts/${receiptId}/confirm-labels`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}` },
    })
    expect(confirmLabelsRes.status).toBe(200)
    expect((await confirmLabelsRes.json()).data.status).toBe('LABELS_PRINTED')

    const completeInspectionRes = await app.request(`/api/v1/goods-receipts/${receiptId}/complete-inspection`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}` },
    })
    expect(completeInspectionRes.status).toBe(200)
    expect((await completeInspectionRes.json()).data.status).toBe('PENDING_WAREHOUSE_IN')

    const pendingListRes = await app.request('/api/v1/goods-receipts?status=PENDING_WAREHOUSE_IN', {
      headers: { Authorization: `Bearer ${operatorToken}` },
    })
    expect(pendingListRes.status).toBe(200)
    const pendingBody = await pendingListRes.json()
    expect(pendingBody.data.receipts.some((r: any) => r.id === receiptId)).toBe(true)

    const startWarehousingRes = await app.request(`/api/v1/goods-receipts/${receiptId}/start-warehousing`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${operatorToken}` },
    })
    expect(startWarehousingRes.status).toBe(200)
    expect((await startWarehousingRes.json()).data.status).toBe('WAREHOUSING')

    const receiptDetailRes = await app.request(`/api/v1/goods-receipts/${receiptId}`, {
      headers: { Authorization: `Bearer ${qualityToken}` },
    })
    const receiptDetail = await receiptDetailRes.json()
    const itemUpdates = receiptDetail.data.items.map((item: any) => ({ itemId: item.id, actualLocationId }))

    const confirmWarehouseInRes = await app.request(`/api/v1/goods-receipts/${receiptId}/confirm-warehouse-in`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${operatorToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemUpdates }),
    })
    expect(confirmWarehouseInRes.status).toBe(200)
    const confirmWarehouseInBody = await confirmWarehouseInRes.json()
    expect(confirmWarehouseInBody.data.status).toBe('COMPLETED')
    expect(confirmWarehouseInBody.data.inventoryUpdated).toBe(true)

    const poDefect = await createPurchaseOrder('PO-GR-002')
    const startDefectRes = await app.request('/api/v1/goods-receipts/start-receiving', {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ purchaseOrderId: poDefect.id, warehouseId, receivedAt: new Date().toISOString(), receiverName: 'Nhan vien C' }),
    })
    const defectReceiptId = (await startDefectRes.json()).data.id

    const defectInspectRes = await app.request(`/api/v1/goods-receipts/${defectReceiptId}/inspect`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ result: 'DEFECT', inspectionResult: { exterior: 'tray', quantityDelivery: 4, quantityPo: 5, quality: 'bad', packaging: 'torn' }, defectDescription: 'Sai so luong va bao bi hong nghiem trong' }),
    })
    expect(defectInspectRes.status).toBe(200)
    expect((await defectInspectRes.json()).data.status).toBe('HAS_DEFECTS')

    const handleDefectRes = await app.request(`/api/v1/goods-receipts/${defectReceiptId}/handle-defect`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${directorToken}` },
    })
    expect(handleDefectRes.status).toBe(200)
    expect((await handleDefectRes.json()).data.status).toBe('PROCESSING_WITH_SUPPLIER')

    const rbacCreateRes = await app.request('/api/v1/goods-receipts/start-receiving', {
      method: 'POST',
      headers: { Authorization: `Bearer ${accountingToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ purchaseOrderId: poDefect.id, warehouseId, receivedAt: new Date().toISOString(), receiverName: 'No Access' }),
    })
    expect(rbacCreateRes.status).toBe(403)

    const rbacInspectRes = await app.request(`/api/v1/goods-receipts/${defectReceiptId}/inspect`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accountingToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ result: 'PASS', inspectionResult: { exterior: 'ok', quantityDelivery: 4, quantityPo: 4, quality: 'ok', packaging: 'ok' } }),
    })
    expect(rbacInspectRes.status).toBe(403)

    const rbacWarehouseRes = await app.request(`/api/v1/goods-receipts/${receiptId}/start-warehousing`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accountingToken}` },
    })
    expect(rbacWarehouseRes.status).toBe(403)
  })
})
