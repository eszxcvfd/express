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

describe('Inventory Route Integration', { timeout: 60000, hookTimeout: 60000 }, () => {
  const warehouseId = 'wh-inv-001'
  const supplierId = 'sup-inv-001'
  const productId = 'prod-inv-001'
  const productId2 = 'prod-inv-002'
  const locationId = 'loc-inv-001'

  let qualityToken = ''
  let operatorToken = ''
  let qualityId = ''
  let operatorId = ''

  beforeAll(async () => {
    process.env.NODE_ENV = 'test'
    await bootstrap()
  })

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

    const [qs] = await db.insert(users).values({ username: 'qsinv', passwordHash: 'hash', fullName: 'QS INV', employeeCode: 'QSINV', role: 'quality_management_staff' }).returning()
    const [op] = await db.insert(users).values({ username: 'opinv', passwordHash: 'hash', fullName: 'OP INV', employeeCode: 'OPINV', role: 'warehouse_operator' }).returning()
    qualityId = qs.id
    operatorId = op.id

    qualityToken = await signAccessToken(qualityId, 'qsinv', 'QS INV', 'quality_management_staff')
    operatorToken = await signAccessToken(operatorId, 'opinv', 'OP INV', 'warehouse_operator')

    await redis.set(`session:active:${qualityId}`, '1')
    await redis.set(`session:active:${operatorId}`, '1')

    await db.insert(warehouses).values({ id: warehouseId, name: 'Warehouse INV', code: 'WH-INV' })
    await db.insert(suppliers).values({ id: supplierId, name: 'Supplier INV' })
    await db.insert(products).values([
      { id: productId, name: 'Product INV 1', sku: 'PINV1', category: 'C1', unit: 'cai', price: 120 },
      { id: productId2, name: 'Product INV 2', sku: 'PINV2', category: 'C2', unit: 'cai', price: 130 },
    ])
    await db.insert(storageLocations).values({ id: locationId, warehouseId, code: 'INV-A1', description: 'INV Location', status: 'active' })
  })

  it('returns inventory and movement rows after GR completion', async () => {
    const [plan] = await db.insert(importPlans).values({
      planCode: 'PLAN-INV-001',
      qualityStaffId: qualityId,
      warehouseId,
      expectedDate: new Date(),
      status: 'ACCOUNTING_APPROVED',
    }).returning()

    const [request] = await db.insert(importRequests).values({
      requestCode: 'REQ-INV-001',
      planId: plan.id,
      status: 'WAREHOUSE_DIRECTOR_APPROVED',
    }).returning()

    const [order] = await db.insert(purchaseOrders).values({
      orderCode: 'PO-INV-001',
      requestId: request.id,
      supplierId,
      status: 'WAITING_RECEIVING',
    }).returning()

    await db.insert(purchaseOrderItems).values([
      { orderId: order.id, productId, quantity: 3, unitPrice: 100, subtotal: 300 },
      { orderId: order.id, productId: productId2, quantity: 2, unitPrice: 150, subtotal: 300 },
    ])

    const startRes = await app.request('/api/v1/goods-receipts/start-receiving', {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ purchaseOrderId: order.id, warehouseId, receivedAt: new Date().toISOString(), receiverName: 'INV Starter' }),
    })
    const receiptId = (await startRes.json()).data.id as string

    await app.request(`/api/v1/goods-receipts/${receiptId}/inspect`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ result: 'PASS', inspectionResult: { exterior: 'ok', quantityDelivery: 5, quantityPo: 5, quality: 'ok', packaging: 'ok' } }),
    })
    await app.request(`/api/v1/goods-receipts/${receiptId}/sign`, { method: 'POST', headers: { Authorization: `Bearer ${qualityToken}` } })
    await app.request(`/api/v1/goods-receipts/${receiptId}/create-gr`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: [
          { productId, actualQuantity: 3, plannedLocationId: locationId },
          { productId: productId2, actualQuantity: 2, plannedLocationId: locationId },
        ],
        packages: [
          { productId, quantity: 3, locationId },
          { productId: productId2, quantity: 2, locationId },
        ],
      }),
    })
    await app.request(`/api/v1/goods-receipts/${receiptId}/confirm-labels`, { method: 'POST', headers: { Authorization: `Bearer ${qualityToken}` } })
    await app.request(`/api/v1/goods-receipts/${receiptId}/complete-inspection`, { method: 'POST', headers: { Authorization: `Bearer ${qualityToken}` } })
    await app.request(`/api/v1/goods-receipts/${receiptId}/start-warehousing`, { method: 'POST', headers: { Authorization: `Bearer ${operatorToken}` } })

    const detailRes = await app.request(`/api/v1/goods-receipts/${receiptId}`, {
      headers: { Authorization: `Bearer ${qualityToken}` },
    })
    const detail = await detailRes.json()

    await app.request(`/api/v1/goods-receipts/${receiptId}/confirm-warehouse-in`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${operatorToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemUpdates: detail.data.items.map((item: any) => ({ itemId: item.id, actualLocationId: locationId })),
      }),
    })

    const inventoryRes = await app.request(`/api/v1/inventory?warehouseId=${warehouseId}`, {
      headers: { Authorization: `Bearer ${qualityToken}` },
    })
    expect(inventoryRes.status).toBe(200)
    const inventoryBody = await inventoryRes.json()
    expect(inventoryBody.data.length).toBe(2)

    const movementsRes = await app.request(`/api/v1/inventory/movements?receiptId=${receiptId}`, {
      headers: { Authorization: `Bearer ${qualityToken}` },
    })
    expect(movementsRes.status).toBe(200)
    const movementsBody = await movementsRes.json()
    expect(movementsBody.data.length).toBe(2)
  })
})
