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
      warehouseId,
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

  it('meets performance gates for 500+ list and 50-item warehouse confirmation', async () => {
    const listPlans = await db.insert(importPlans).values(
      Array.from({ length: 520 }).map((_, idx) => ({
        planCode: `PLAN-PERF-LIST-${String(idx + 1).padStart(4, '0')}`,
        qualityStaffId: qualityId,
        warehouseId,
        expectedDate: new Date(),
        status: 'ACCOUNTING_APPROVED' as const,
      })),
    ).returning()
    const listRequests = await db.insert(importRequests).values(
      listPlans.map((plan, idx) => ({
        requestCode: `REQ-PERF-LIST-${String(idx + 1).padStart(4, '0')}`,
        planId: plan.id,
        status: 'WAREHOUSE_DIRECTOR_APPROVED' as const,
      })),
    ).returning()

    const listOrders = await db.insert(purchaseOrders).values(
      listRequests.map((request, idx) => ({
        orderCode: `PO-PERF-LIST-${String(idx + 1).padStart(4, '0')}`,
        requestId: request.id,
        supplierId,
        warehouseId,
        status: 'WAITING_RECEIVING' as const,
      })),
    ).returning()

    const listSeedRows = listOrders.map((order, idx) => ({
      purchaseOrderId: order.id,
      warehouseId,
      receiptCode: `GR-PERF-${String(idx + 1).padStart(4, '0')}`,
      status: 'PENDING_WAREHOUSE_IN' as const,
      receivedAt: new Date(),
      receiverName: `Receiver ${idx + 1}`,
      createdBy: qualityId,
      updatedBy: qualityId,
    }))
    await db.insert(goodsReceipts).values(listSeedRows)

    const listStart = Date.now()
    const listRes = await app.request('/api/v1/goods-receipts?status=PENDING_WAREHOUSE_IN&limit=1000&offset=0', {
      headers: { Authorization: `Bearer ${qualityToken}` },
    })
    const listMs = Date.now() - listStart
    expect(listRes.status).toBe(200)
    expect(listMs).toBeLessThan(1000)

    const [plan50] = await db.insert(importPlans).values({
      planCode: 'PLAN-PERF-050',
      qualityStaffId: qualityId,
      warehouseId,
      expectedDate: new Date(),
      status: 'ACCOUNTING_APPROVED',
    }).returning()

    const [request50] = await db.insert(importRequests).values({
      requestCode: 'REQ-PERF-050',
      planId: plan50.id,
      status: 'WAREHOUSE_DIRECTOR_APPROVED',
    }).returning()

    const [order50] = await db.insert(purchaseOrders).values({
      orderCode: 'PO-PERF-050',
      requestId: request50.id,
      supplierId,
      warehouseId,
      status: 'WAITING_RECEIVING',
    }).returning()

    const perfProducts = Array.from({ length: 50 }).map((_, idx) => ({
      id: `prod-perf-${String(idx + 1).padStart(3, '0')}`,
      name: `Perf Product ${idx + 1}`,
      sku: `PERF-${String(idx + 1).padStart(3, '0')}`,
      category: 'PERF',
      unit: 'cai',
      price: 100 + idx,
    }))
    await db.insert(products).values(perfProducts)

    const itemRows = perfProducts.map((perfProduct, idx) => ({
      orderId: order50.id,
      productId: perfProduct.id,
      quantity: idx + 1,
      unitPrice: 100,
      subtotal: (idx + 1) * 100,
    }))
    await db.insert(purchaseOrderItems).values(itemRows)

    const startRes = await app.request('/api/v1/goods-receipts/start-receiving', {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ purchaseOrderId: order50.id, warehouseId, receivedAt: new Date().toISOString(), receiverName: 'PERF Starter' }),
    })
    const receiptId = (await startRes.json()).data.id as string

    await app.request(`/api/v1/goods-receipts/${receiptId}/inspect`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ result: 'PASS', inspectionResult: { exterior: 'ok', quantityDelivery: 1275, quantityPo: 1275, quality: 'ok', packaging: 'ok' } }),
    })
    await app.request(`/api/v1/goods-receipts/${receiptId}/sign`, { method: 'POST', headers: { Authorization: `Bearer ${qualityToken}` } })
    await app.request(`/api/v1/goods-receipts/${receiptId}/create-gr`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${qualityToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        items: itemRows.map((item) => ({ productId: item.productId, actualQuantity: item.quantity, plannedLocationId: locationId })),
        packages: itemRows.map((item) => ({ productId: item.productId, quantity: item.quantity, locationId })),
      }),
    })
    await app.request(`/api/v1/goods-receipts/${receiptId}/confirm-labels`, { method: 'POST', headers: { Authorization: `Bearer ${qualityToken}` } })
    await app.request(`/api/v1/goods-receipts/${receiptId}/complete-inspection`, { method: 'POST', headers: { Authorization: `Bearer ${qualityToken}` } })
    await app.request(`/api/v1/goods-receipts/${receiptId}/start-warehousing`, { method: 'POST', headers: { Authorization: `Bearer ${operatorToken}` } })

    const detailRes = await app.request(`/api/v1/goods-receipts/${receiptId}`, {
      headers: { Authorization: `Bearer ${qualityToken}` },
    })
    const detail = await detailRes.json()

    const confirmStart = Date.now()
    const confirmRes = await app.request(`/api/v1/goods-receipts/${receiptId}/confirm-warehouse-in`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${operatorToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemUpdates: detail.data.items.map((item: any) => ({ itemId: item.id, actualLocationId: locationId })),
      }),
    })
    const confirmMs = Date.now() - confirmStart

    expect(confirmRes.status).toBe(200)
    expect(confirmMs).toBeLessThan(5000)
  })
})
