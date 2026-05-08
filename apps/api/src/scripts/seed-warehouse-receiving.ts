import 'dotenv/config'
import { db, bootstrap } from '../db'
import { documentStatuses, purchaseOrders, storageLocations } from '../db/schema'
import { DOCUMENT_STATUSES } from '@wms/shared'
import { eq } from 'drizzle-orm'

async function seedStorageLocations() {
  const rows = []
  const warehouses = ['wh-001', 'wh-002', 'wh-003']
  const zones = ['A', 'B', 'C']

  for (const warehouseId of warehouses) {
    for (const zone of zones) {
      for (const shelf of [1, 2]) {
        const code = `${zone}1-${shelf}`
        rows.push({
          id: `loc-${warehouseId}-${zone.toLowerCase()}1-${shelf}`,
          warehouseId,
          code,
          description: `Dãy ${zone}, Kệ 1, Tầng ${shelf}`,
          status: 'active',
        })
      }
    }
  }

  for (const row of rows) {
    await db.insert(storageLocations).values(row).onConflictDoUpdate({
      target: storageLocations.id,
      set: {
        warehouseId: row.warehouseId,
        code: row.code,
        description: row.description,
        status: row.status,
      },
    })
  }

  console.log(`Seeded storage locations: ${rows.length}`)
}

async function seedGoodsReceiptStatuses() {
  const requiredCodes = [
    'WAITING_RECEIVING',
    'UNDER_INSPECTION',
    'INSPECTION_PASSED',
    'HAS_DEFECTS',
    'PROCESSING_WITH_SUPPLIER',
    'SIGNED',
    'GR_CREATED',
    'LABELS_PRINTED',
    'PENDING_WAREHOUSE_IN',
    'WAREHOUSING',
    'COMPLETED',
    'WAITING_PERIOD',
    'RECEIVED',
  ] as const

  for (const code of requiredCodes) {
    const status = DOCUMENT_STATUSES[code]
    await db.insert(documentStatuses).values({
      code: status.code,
      labelVi: status.labelVi,
      badgeColor: status.badgeColor,
      badgeTextColor: status.badgeTextColor,
    }).onConflictDoUpdate({
      target: documentStatuses.code,
      set: {
        labelVi: status.labelVi,
        badgeColor: status.badgeColor,
        badgeTextColor: status.badgeTextColor,
      },
    })
  }

  console.log(`Seeded GR document statuses: ${requiredCodes.length}`)
}

async function seedDemoPurchaseOrderStatus() {
  const existing = await db.query.purchaseOrders.findFirst()
  if (existing) {
    await db.update(purchaseOrders).set({ status: 'WAITING_RECEIVING' }).where(eq(purchaseOrders.id, existing.id))
    console.log(`Marked existing PO as WAITING_RECEIVING: ${existing.orderCode}`)
    return
  }

  console.log('Skipped demo PO status seed: no purchase order found')
}

async function run() {
  await bootstrap()
  await seedStorageLocations()
  await seedGoodsReceiptStatuses()
  await seedDemoPurchaseOrderStatus()
  console.log('Warehouse receiving seed complete.')
}

run().catch((err) => {
  console.error('Warehouse receiving seed failed:', err)
  process.exit(1)
})
