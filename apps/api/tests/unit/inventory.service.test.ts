import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { and, eq } from 'drizzle-orm';
import { db, bootstrap } from '../../src/db';
import { inventory, inventoryLocations, inventoryMovements, products, storageLocations, users, warehouses } from '../../src/db/schema';
import { updateInventory } from '../../src/services/inventory.service';

describe('InventoryService - updateInventory', () => {
  const warehouseId = 'wh-inv-test-001';
  const locationId = 'loc-wh-inv-test-001-a1-1';
  const productId = 'prod-inv-001';
  const receiptId = '44444444-4444-4444-8444-444444444444';
  const actorId = '55555555-5555-4555-8555-555555555555';

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = '';
    await bootstrap();
  });

  beforeEach(async () => {
    await db.delete(inventoryMovements);
    await db.delete(inventoryLocations);
    await db.delete(inventory);
    await db.delete(storageLocations);
    await db.delete(products);
    await db.delete(warehouses);
    await db.delete(users);

    await db.insert(users).values({
      id: actorId,
      username: 'inventory_actor',
      passwordHash: 'hash',
      fullName: 'Inventory Actor',
      employeeCode: 'INV001',
      role: 'warehouse_operator',
    });

    await db.insert(warehouses).values({
      id: warehouseId,
      name: 'Warehouse Inventory Test',
      code: 'WHINV',
    });

    await db.insert(storageLocations).values({
      id: locationId,
      warehouseId,
      code: 'A1-1',
      description: 'Inventory test location',
      status: 'active',
    });

    await db.insert(products).values({
      id: productId,
      name: 'Inventory Product',
      sku: 'INV-001',
      category: 'General',
      unit: 'cai',
      price: 1000,
    });
  });

  it('inserts new inventory row when product not in warehouse', async () => {
    await updateInventory(db, {
      receiptId,
      actorId,
      items: [{ productId, warehouseId, locationId, actualQuantity: 5 }],
    });

    const row = await db.query.inventory.findFirst({
      where: and(eq(inventory.warehouseId, warehouseId), eq(inventory.productId, productId)),
    });
    expect(row?.quantity).toBe(5);
  });

  it('increments existing inventory quantity', async () => {
    await db.insert(inventory).values({
      warehouseId,
      productId,
      quantity: 10,
    });

    await updateInventory(db, {
      receiptId,
      actorId,
      items: [{ productId, warehouseId, locationId, actualQuantity: 7 }],
    });

    const row = await db.query.inventory.findFirst({
      where: and(eq(inventory.warehouseId, warehouseId), eq(inventory.productId, productId)),
    });
    expect(row?.quantity).toBe(17);
  });

  it('inserts inventory_locations row per location', async () => {
    await updateInventory(db, {
      receiptId,
      actorId,
      items: [{ productId, warehouseId, locationId, actualQuantity: 3 }],
    });

    const row = await db.query.inventoryLocations.findFirst({
      where: and(eq(inventoryLocations.locationId, locationId), eq(inventoryLocations.productId, productId)),
    });
    expect(row?.quantity).toBe(3);
  });

  it('creates inventory movement with expected fields', async () => {
    await db.insert(inventory).values({
      warehouseId,
      productId,
      quantity: 4,
    });

    await updateInventory(db, {
      receiptId,
      actorId,
      items: [{ productId, warehouseId, locationId, actualQuantity: 6 }],
    });

    const movement = await db.query.inventoryMovements.findFirst({
      where: eq(inventoryMovements.referenceId, receiptId),
    });
    expect(movement?.movementType).toBe('GOODS_RECEIPT');
    expect(movement?.referenceType).toBe('goods_receipt');
    expect(movement?.quantityDelta).toBe(6);
    expect(movement?.quantityBefore).toBe(4);
    expect(movement?.quantityAfter).toBe(10);
  });
});
