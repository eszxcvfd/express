import { pgTable, uuid, varchar, integer, boolean, timestamp, text, jsonb, uniqueIndex, index } from 'drizzle-orm/pg-core'

export const modules = pgTable('modules', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: varchar('slug', { length: 64 }).unique().notNull(),
  displayNameVi: varchar('display_name_vi', { length: 128 }).notNull(),
  navOrder: integer('nav_order').default(0).notNull(),
  enabled: integer('enabled').default(1).notNull(),
  routePath: varchar('route_path', { length: 256 }).notNull(),
  category: varchar('category', { length: 64 }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const auditEntries = pgTable('audit_entries', {
  id: uuid('id').primaryKey().defaultRandom(),
  recordId: uuid('record_id').notNull(),
  recordTable: varchar('record_table', { length: 64 }).notNull(),
  actorId: varchar('actor_id', { length: 128 }).notNull(),
  actorName: varchar('actor_name', { length: 256 }).notNull(),
  actionType: varchar('action_type', { length: 32 }).notNull(),
  diff: jsonb('diff'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const notifications = pgTable('notifications', {
  id: uuid('id').primaryKey().defaultRandom(),
  severity: varchar('severity', { length: 16 }).notNull(),
  messageVi: text('message_vi').notNull(),
  targetUserId: varchar('target_user_id', { length: 128 }),
  dismissed: integer('dismissed').default(0).notNull(),
  autoDismissMs: integer('auto_dismiss_ms').default(5000).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const documentStatuses = pgTable('document_statuses', {
  code: varchar('code', { length: 32 }).primaryKey(),
  labelVi: varchar('label_vi', { length: 64 }).notNull(),
  badgeColor: varchar('badge_color', { length: 32 }).notNull(),
  badgeTextColor: varchar('badge_text_color', { length: 32 }).notNull(),
})

export const qstashEvents = pgTable('qstash_events', {
  id: uuid('id').primaryKey().defaultRandom(),
  eventType: varchar('event_type', { length: 64 }).notNull(),
  payload: jsonb('payload').notNull(),
  qstashMessageId: varchar('qstash_message_id', { length: 256 }),
  status: varchar('status', { length: 16 }).default('pending').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  processedAt: timestamp('processed_at', { withTimezone: true }),
})

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  username: varchar('username', { length: 64 }).unique().notNull(),
  passwordHash: varchar('password_hash', { length: 256 }).notNull(),
  fullName: varchar('full_name', { length: 256 }).notNull(),
  employeeCode: varchar('employee_code', { length: 32 }).unique().notNull(),
  email: varchar('email', { length: 256 }),
  role: varchar('role', { length: 64 }).notNull(),
  status: varchar('status', { length: 16 }).default('active').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
})

export const products = pgTable('products', {
  id: varchar('id', { length: 32 }).primaryKey(),
  name: varchar('name', { length: 256 }).notNull(),
  sku: varchar('sku', { length: 64 }).unique().notNull(),
  category: varchar('category', { length: 64 }).notNull(),
  unit: varchar('unit', { length: 32 }).notNull(),
  price: integer('price').notNull(),
  description: text('description'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const suppliers = pgTable('suppliers', {
  id: varchar('id', { length: 32 }).primaryKey(),
  name: varchar('name', { length: 256 }).notNull(),
  email: varchar('email', { length: 256 }),
  phone: varchar('phone', { length: 32 }),
  address: text('address'),
  taxCode: varchar('tax_code', { length: 32 }),
  status: varchar('status', { length: 16 }).default('active').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const warehouses = pgTable('warehouses', {
  id: varchar('id', { length: 32 }).primaryKey(),
  name: varchar('name', { length: 256 }).notNull(),
  code: varchar('code', { length: 64 }).unique().notNull(),
  address: text('address'),
  managerName: varchar('manager_name', { length: 256 }),
  managerPhone: varchar('manager_phone', { length: 32 }),
  status: varchar('status', { length: 16 }).default('active').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const supplierProducts = pgTable('supplier_products', {
  id: uuid('id').primaryKey().defaultRandom(),
  supplierId: varchar('supplier_id', { length: 32 }).references(() => suppliers.id).notNull(),
  productId: varchar('product_id', { length: 32 }).references(() => products.id).notNull(),
  priceAtSupplier: integer('price_at_supplier'),
  leadTimeDays: integer('lead_time_days'),
  isActive: boolean('is_active').default(true).notNull(),
}, (table) => ({
  unq: uniqueIndex('supplier_products_supplier_id_product_id_unq').on(table.supplierId, table.productId),
}))

export const importPlans = pgTable('import_plans', {
  id: uuid('id').primaryKey().defaultRandom(),
  planCode: varchar('plan_code', { length: 64 }).unique().notNull(),
  qualityStaffId: uuid('quality_staff_id').references(() => users.id).notNull(),
  warehouseId: varchar('warehouse_id', { length: 32 }).references(() => warehouses.id).notNull(),
  expectedDate: timestamp('expected_date', { withTimezone: true }).notNull(),
  periodNote: text('period_note'),
  status: varchar('status', { length: 64 }).default('DRAFT').notNull(),
  accountingNote: text('accounting_note'),
  accountingActorId: uuid('accounting_actor_id').references(() => users.id),
  accountingActedAt: timestamp('accounting_acted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export const importPlanItems = pgTable('import_plan_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  planId: uuid('plan_id').references(() => importPlans.id).notNull(),
  productId: varchar('product_id', { length: 32 }).references(() => products.id).notNull(),
  supplierId: varchar('supplier_id', { length: 32 }).references(() => suppliers.id).notNull(),
  quantity: integer('quantity').notNull(),
  expectedPrice: integer('expected_price'),
  notes: text('notes'),
}, (table) => ({
  unq: uniqueIndex('import_plan_items_plan_product_supplier_unq').on(table.planId, table.productId, table.supplierId),
}))

export const importRequests = pgTable('import_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  requestCode: varchar('request_code', { length: 64 }).unique().notNull(),
  planId: uuid('plan_id').references(() => importPlans.id).unique().notNull(),
  status: varchar('status', { length: 64 }).default('PENDING_WAREHOUSE_DIRECTOR').notNull(),
  warehouseDirectorNote: text('warehouse_director_note'),
  warehouseDirectorActorId: uuid('warehouse_director_actor_id').references(() => users.id),
  warehouseDirectorActedAt: timestamp('warehouse_director_acted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export const purchaseOrders = pgTable('purchase_orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderCode: varchar('order_code', { length: 64 }).unique().notNull(),
  requestId: uuid('request_id').references(() => importRequests.id).unique().notNull(),
  supplierId: varchar('supplier_id', { length: 32 }).references(() => suppliers.id).notNull(),
  status: varchar('status', { length: 64 }).default('WAITING_PERIOD').notNull(),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
  cancelReason: text('cancel_reason'),
  cancelActorId: uuid('cancel_actor_id').references(() => users.id),
  notes: text('notes'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
})

export const purchaseOrderItems = pgTable('purchase_order_items', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').references(() => purchaseOrders.id).notNull(),
  productId: varchar('product_id', { length: 32 }).references(() => products.id).notNull(),
  quantity: integer('quantity').notNull(),
  unitPrice: integer('unit_price').notNull(),
  subtotal: integer('subtotal').notNull(),
})

export const supplierResponses = pgTable('supplier_responses', {
  id: uuid('id').primaryKey().defaultRandom(),
  orderId: uuid('order_id').references(() => purchaseOrders.id).unique().notNull(),
  hasStock: boolean('has_stock').notNull(),
  responseNote: text('response_note'),
  respondedAt: timestamp('responded_at', { withTimezone: true }).defaultNow().notNull(),
  respondedBy: uuid('responded_by').references(() => users.id).notNull(),
})

export const statusHistory = pgTable('status_history', {
  id: uuid('id').primaryKey().defaultRandom(),
  entityType: varchar('entity_type', { length: 32 }).notNull(),
  entityId: uuid('entity_id').notNull(),
  actorId: uuid('actor_id').references(() => users.id),
  actorRole: varchar('actor_role', { length: 64 }),
  action: varchar('action', { length: 64 }).notNull(),
  fromStatus: varchar('from_status', { length: 64 }),
  toStatus: varchar('to_status', { length: 64 }).notNull(),
  reason: text('reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
}, (table) => ({
  idx: index('status_history_entity_created_idx').on(table.entityType, table.entityId, table.createdAt),
}))

