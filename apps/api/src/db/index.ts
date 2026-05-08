import { neon } from '@neondatabase/serverless'
import { sql } from 'drizzle-orm'
import { drizzle as drizzleNeon } from 'drizzle-orm/neon-http'
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite'
import { PGlite } from '@electric-sql/pglite'
import * as schema from './schema'
import { DOCUMENT_STATUSES } from '@wms/shared'
import path from 'path'
import fs from 'fs'

const databaseUrl = process.env.DATABASE_URL
const isDummy = !databaseUrl || databaseUrl.includes('dummy')
const isTest = process.env.NODE_ENV === 'test'
const dataDir = path.resolve(process.cwd(), '.pglite-data')

let _db: any = null
let client: PGlite | null = null

if (isDummy && isTest) {
  client = new PGlite()
  _db = drizzlePglite(client, { schema })
} else if (!isDummy) {
  // @neondatabase/serverless HTTP driver doesn't support channel_binding param - strip it
  const neonUrl = databaseUrl!.replace(/[&?]channel_binding=[^&]*/g, '')
  _db = drizzleNeon(neon(neonUrl), { schema })
}

export const db = new Proxy({} as any, {
  get(target, prop) {
    if (!_db) {
      throw new Error('Database not initialized. Ensure bootstrap() is called and awaited.')
    }
    return _db[prop]
  }
})

export async function bootstrap() {
  if (isTest) {
    client = new PGlite()
    _db = drizzlePglite(client, { schema })
  } else if (isDummy) {
    await fs.promises.mkdir(dataDir, { recursive: true })
    client = new PGlite(dataDir)
    _db = drizzlePglite(client, { schema })
  }

  console.log('Bootstrapping database schema...')
  
  const statements = [
    `CREATE TABLE IF NOT EXISTS modules (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      slug VARCHAR(64) UNIQUE NOT NULL,
      display_name_vi VARCHAR(128) NOT NULL,
      nav_order INTEGER DEFAULT 0 NOT NULL,
      enabled INTEGER DEFAULT 1 NOT NULL,
      route_path VARCHAR(256) NOT NULL,
      category VARCHAR(64),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS audit_entries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      record_id UUID NOT NULL,
      record_table VARCHAR(64) NOT NULL,
      actor_id VARCHAR(128) NOT NULL,
      actor_name VARCHAR(256) NOT NULL,
      action_type VARCHAR(32) NOT NULL,
      diff JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS notifications (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      severity VARCHAR(16) NOT NULL,
      message_vi TEXT NOT NULL,
      target_user_id VARCHAR(128),
      dismissed INTEGER DEFAULT 0 NOT NULL,
      auto_dismiss_ms INTEGER DEFAULT 5000 NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS document_statuses (
      code VARCHAR(32) PRIMARY KEY,
      label_vi VARCHAR(64) NOT NULL,
      badge_color VARCHAR(32) NOT NULL,
      badge_text_color VARCHAR(32) NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS qstash_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      event_type VARCHAR(64) NOT NULL,
      payload JSONB NOT NULL,
      qstash_message_id VARCHAR(256),
      status VARCHAR(16) DEFAULT 'pending' NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
      processed_at TIMESTAMP WITH TIME ZONE
    )`,
    `CREATE TABLE IF NOT EXISTS suppliers (
      id VARCHAR(32) PRIMARY KEY,
      name VARCHAR(256) NOT NULL,
      email VARCHAR(256),
      phone VARCHAR(32),
      address TEXT,
      tax_code VARCHAR(32),
      status VARCHAR(16) DEFAULT 'active' NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS products (
      id VARCHAR(32) PRIMARY KEY,
      name VARCHAR(256) NOT NULL,
      sku VARCHAR(64) UNIQUE NOT NULL,
      category VARCHAR(64) NOT NULL,
      unit VARCHAR(32) NOT NULL,
      price INTEGER NOT NULL,
      description TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS warehouses (
      id VARCHAR(32) PRIMARY KEY,
      name VARCHAR(256) NOT NULL,
      code VARCHAR(64) UNIQUE NOT NULL,
      address TEXT,
      manager_name VARCHAR(256),
      manager_phone VARCHAR(32),
      status VARCHAR(16) DEFAULT 'active' NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      username VARCHAR(64) UNIQUE NOT NULL,
      password_hash VARCHAR(256) NOT NULL,
      full_name VARCHAR(256) NOT NULL,
      employee_code VARCHAR(32) UNIQUE NOT NULL,
      email VARCHAR(256),
      role VARCHAR(64) NOT NULL,
      supplier_id VARCHAR(32) REFERENCES suppliers(id),
      status VARCHAR(16) DEFAULT 'active' NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
      deleted_at TIMESTAMP WITH TIME ZONE
    )`,
    `CREATE TABLE IF NOT EXISTS supplier_products (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      supplier_id VARCHAR(32) NOT NULL REFERENCES suppliers(id),
      product_id VARCHAR(32) NOT NULL REFERENCES products(id),
      price_at_supplier INTEGER,
      lead_time_days INTEGER,
      is_active BOOLEAN DEFAULT TRUE NOT NULL,
      CONSTRAINT supplier_products_supplier_id_product_id_unq UNIQUE (supplier_id, product_id)
    )`,
    `CREATE TABLE IF NOT EXISTS import_plans (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      plan_code VARCHAR(64) UNIQUE NOT NULL,
      quality_staff_id UUID NOT NULL REFERENCES users(id),
      warehouse_id VARCHAR(32) NOT NULL REFERENCES warehouses(id),
      expected_date TIMESTAMP WITH TIME ZONE NOT NULL,
      period_note TEXT,
      status VARCHAR(64) DEFAULT 'DRAFT' NOT NULL,
      accounting_note TEXT,
      accounting_actor_id UUID REFERENCES users(id),
      accounting_acted_at TIMESTAMP WITH TIME ZONE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS import_plan_items (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      plan_id UUID NOT NULL REFERENCES import_plans(id),
      product_id VARCHAR(32) NOT NULL REFERENCES products(id),
      supplier_id VARCHAR(32) NOT NULL REFERENCES suppliers(id),
      quantity INTEGER NOT NULL,
      expected_price INTEGER,
      notes TEXT,
      CONSTRAINT import_plan_items_plan_product_supplier_unq UNIQUE (plan_id, product_id, supplier_id)
    )`,
    `CREATE TABLE IF NOT EXISTS import_requests (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      request_code VARCHAR(64) UNIQUE NOT NULL,
      plan_id UUID UNIQUE NOT NULL REFERENCES import_plans(id),
      status VARCHAR(64) DEFAULT 'PENDING_WAREHOUSE_DIRECTOR' NOT NULL,
      warehouse_director_note TEXT,
      warehouse_director_actor_id UUID REFERENCES users(id),
      warehouse_director_acted_at TIMESTAMP WITH TIME ZONE,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS purchase_orders (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      order_code VARCHAR(64) UNIQUE NOT NULL,
      request_id UUID UNIQUE NOT NULL REFERENCES import_requests(id),
      supplier_id VARCHAR(32) NOT NULL REFERENCES suppliers(id),
      warehouse_id VARCHAR(32) NOT NULL REFERENCES warehouses(id),
      status VARCHAR(64) DEFAULT 'WAITING_PERIOD' NOT NULL,
      sent_at TIMESTAMP WITH TIME ZONE,
      cancelled_at TIMESTAMP WITH TIME ZONE,
      cancel_reason TEXT,
      cancel_actor_id UUID REFERENCES users(id),
      notes TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS purchase_order_items (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      order_id UUID NOT NULL REFERENCES purchase_orders(id),
      product_id VARCHAR(32) NOT NULL REFERENCES products(id),
      quantity INTEGER NOT NULL,
      unit_price INTEGER NOT NULL,
      subtotal INTEGER NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS supplier_responses (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      order_id UUID UNIQUE NOT NULL REFERENCES purchase_orders(id),
      has_stock BOOLEAN NOT NULL,
      response_note TEXT,
      responded_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
      responded_by UUID NOT NULL REFERENCES users(id)
    )`,
    `CREATE TABLE IF NOT EXISTS status_history (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      entity_type VARCHAR(32) NOT NULL,
      entity_id UUID NOT NULL,
      actor_id UUID REFERENCES users(id),
      actor_role VARCHAR(64),
      action VARCHAR(64) NOT NULL,
      from_status VARCHAR(64),
      to_status VARCHAR(64) NOT NULL,
      reason TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS storage_locations (
      id VARCHAR(32) PRIMARY KEY,
      warehouse_id VARCHAR(32) NOT NULL REFERENCES warehouses(id),
      code VARCHAR(32) NOT NULL,
      description TEXT,
      status VARCHAR(16) DEFAULT 'active' NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
      CONSTRAINT storage_locations_warehouse_code_unq UNIQUE (warehouse_id, code)
    )`,
    `CREATE TABLE IF NOT EXISTS goods_receipts (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      receipt_code VARCHAR(64) UNIQUE NOT NULL,
      purchase_order_id UUID UNIQUE NOT NULL REFERENCES purchase_orders(id),
      warehouse_id VARCHAR(32) NOT NULL REFERENCES warehouses(id),
      status VARCHAR(64) NOT NULL,
      received_at TIMESTAMP WITH TIME ZONE,
      receiver_name VARCHAR(256),
      inspection_result JSONB,
      defect_description TEXT,
      defect_actor_id UUID REFERENCES users(id),
      defect_acted_at TIMESTAMP WITH TIME ZONE,
      signed_by_id UUID REFERENCES users(id),
      signed_at TIMESTAMP WITH TIME ZONE,
      created_by_id UUID REFERENCES users(id),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS goods_receipt_items (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      receipt_id UUID NOT NULL REFERENCES goods_receipts(id),
      product_id VARCHAR(32) NOT NULL REFERENCES products(id),
      expected_quantity INTEGER NOT NULL,
      actual_quantity INTEGER NOT NULL,
      planned_location_id VARCHAR(32) NOT NULL REFERENCES storage_locations(id),
      actual_location_id VARCHAR(32) REFERENCES storage_locations(id),
      mfg_date TIMESTAMP WITH TIME ZONE,
      exp_date TIMESTAMP WITH TIME ZONE,
      CONSTRAINT goods_receipt_items_receipt_product_unq UNIQUE (receipt_id, product_id)
    )`,
    `CREATE TABLE IF NOT EXISTS packages (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      package_code VARCHAR(64) UNIQUE NOT NULL,
      receipt_id UUID NOT NULL REFERENCES goods_receipts(id),
      receipt_item_id UUID NOT NULL REFERENCES goods_receipt_items(id),
      product_id VARCHAR(32) NOT NULL REFERENCES products(id),
      quantity INTEGER NOT NULL,
      location_id VARCHAR(32) NOT NULL REFERENCES storage_locations(id),
      label_printed BOOLEAN DEFAULT FALSE NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
    )`,
    `CREATE TABLE IF NOT EXISTS inventory (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      warehouse_id VARCHAR(32) NOT NULL REFERENCES warehouses(id),
      product_id VARCHAR(32) NOT NULL REFERENCES products(id),
      quantity INTEGER NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
      CONSTRAINT inventory_warehouse_product_unq UNIQUE (warehouse_id, product_id)
    )`,
    `CREATE TABLE IF NOT EXISTS inventory_locations (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      location_id VARCHAR(32) NOT NULL REFERENCES storage_locations(id),
      product_id VARCHAR(32) NOT NULL REFERENCES products(id),
      quantity INTEGER NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL,
      CONSTRAINT inventory_locations_location_product_unq UNIQUE (location_id, product_id)
    )`,
    `CREATE TABLE IF NOT EXISTS inventory_movements (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      warehouse_id VARCHAR(32) NOT NULL REFERENCES warehouses(id),
      location_id VARCHAR(32) NOT NULL REFERENCES storage_locations(id),
      product_id VARCHAR(32) NOT NULL REFERENCES products(id),
      movement_type VARCHAR(32) NOT NULL,
      quantity_delta INTEGER NOT NULL,
      quantity_before INTEGER NOT NULL,
      quantity_after INTEGER NOT NULL,
      reference_id UUID NOT NULL,
      reference_type VARCHAR(32) NOT NULL,
      actor_id UUID REFERENCES users(id),
      notes TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP NOT NULL
    )`
  ]

  for (const statement of statements) {
    await _db.execute(sql.raw(statement))
  }

  console.log('Ensuring database schema is up-to-date...')

  const alterStatements = [
    // purchase_orders - columns that may be missing from older schemas
    `ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS warehouse_id VARCHAR(32) REFERENCES warehouses(id)`,
    `ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS cancel_reason TEXT`,
    `ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS cancel_actor_id UUID REFERENCES users(id)`,
    `ALTER TABLE purchase_orders ADD COLUMN IF NOT EXISTS notes TEXT`,

    // status_history
    `ALTER TABLE status_history ADD COLUMN IF NOT EXISTS actor_role VARCHAR(64)`,

    // import_plans
    `ALTER TABLE import_plans ADD COLUMN IF NOT EXISTS accounting_note TEXT`,
    `ALTER TABLE import_plans ADD COLUMN IF NOT EXISTS accounting_actor_id UUID REFERENCES users(id)`,
    `ALTER TABLE import_plans ADD COLUMN IF NOT EXISTS accounting_acted_at TIMESTAMP WITH TIME ZONE`,

    // import_requests
    `ALTER TABLE import_requests ADD COLUMN IF NOT EXISTS warehouse_director_note TEXT`,
    `ALTER TABLE import_requests ADD COLUMN IF NOT EXISTS warehouse_director_actor_id UUID REFERENCES users(id)`,
    `ALTER TABLE import_requests ADD COLUMN IF NOT EXISTS warehouse_director_acted_at TIMESTAMP WITH TIME ZONE`,
  ]


  for (const statement of alterStatements) {
    try {
      await _db.execute(sql.raw(statement))
    } catch (err: any) {
      // Ignore errors for already existing columns
      if (!err.message?.includes('already exists')) {
        console.warn(`Migration warning for statement: ${statement}`, err.message)
      }
    }
  }

  console.log('Database bootstrap completed.')

  // Seed default statuses if empty
  const statusCount = await _db.select({ count: sql`count(*)` }).from(schema.documentStatuses)
  if (Number(statusCount[0].count) === 0) {
    console.log('Seeding default document statuses...')
    for (const s of Object.values(DOCUMENT_STATUSES)) {
      await _db.insert(schema.documentStatuses).values(s)
    }
  }
}

