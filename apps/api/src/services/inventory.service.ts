import { and, eq, sql } from 'drizzle-orm';
import { db } from '../db';
import { inventory, inventoryLocations, inventoryMovements } from '../db/schema';

type DB = typeof db;

export async function updateInventory(
  dbInstance: DB,
  params: {
    receiptId: string;
    items: Array<{
      productId: string;
      warehouseId: string;
      locationId: string;
      actualQuantity: number;
    }>;
    actorId: string;
  }
) {
  let movementsCreated = 0;

  for (const item of params.items) {
    const currentWarehouse = await dbInstance.query.inventory.findFirst({
      where: and(
        eq(inventory.warehouseId, item.warehouseId),
        eq(inventory.productId, item.productId)
      ),
    });
    const quantityBefore = currentWarehouse?.quantity ?? 0;
    const quantityAfter = quantityBefore + item.actualQuantity;

    await dbInstance
      .insert(inventory)
      .values({
        warehouseId: item.warehouseId,
        productId: item.productId,
        quantity: item.actualQuantity,
      })
      .onConflictDoUpdate({
        target: [inventory.warehouseId, inventory.productId],
        set: {
          quantity: sql`${inventory.quantity} + ${item.actualQuantity}`,
          updatedAt: new Date(),
        },
      });

    await dbInstance
      .insert(inventoryLocations)
      .values({
        locationId: item.locationId,
        productId: item.productId,
        quantity: item.actualQuantity,
      })
      .onConflictDoUpdate({
        target: [inventoryLocations.locationId, inventoryLocations.productId],
        set: {
          quantity: sql`${inventoryLocations.quantity} + ${item.actualQuantity}`,
          updatedAt: new Date(),
        },
      });

    await dbInstance.insert(inventoryMovements).values({
      warehouseId: item.warehouseId,
      locationId: item.locationId,
      productId: item.productId,
      movementType: 'GOODS_RECEIPT',
      quantityDelta: item.actualQuantity,
      quantityBefore,
      quantityAfter,
      referenceId: params.receiptId,
      referenceType: 'goods_receipt',
      actorId: params.actorId,
    });

    movementsCreated += 1;
  }

  return { movementsCreated };
}
