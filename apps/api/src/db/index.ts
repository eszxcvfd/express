import { neon } from '@neondatabase/serverless'
import { drizzle as drizzleNeon } from 'drizzle-orm/neon-http'
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite'
import { PGlite } from '@electric-sql/pglite'
import * as schema from './schema'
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
  _db = drizzleNeon(neon(databaseUrl!), { schema })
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
  if (isDummy && !isTest) {
    await fs.promises.mkdir(dataDir, { recursive: true })
    client = new PGlite(dataDir)
    _db = drizzlePglite(client, { schema })
  }
  
  if (!client) return

  console.log('Bootstrapping PGlite schema...')
  await client.exec(`
    CREATE TABLE IF NOT EXISTS modules (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      slug VARCHAR(64) UNIQUE NOT NULL,
      display_name_vi VARCHAR(128) NOT NULL,
      nav_order INTEGER DEFAULT 0 NOT NULL,
      enabled INTEGER DEFAULT 1 NOT NULL,
      route_path VARCHAR(256) NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
    );
    
    CREATE TABLE IF NOT EXISTS audit_entries (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      record_id UUID NOT NULL,
      record_table VARCHAR(64) NOT NULL,
      actor_id VARCHAR(128) NOT NULL,
      actor_name VARCHAR(256) NOT NULL,
      action_type VARCHAR(32) NOT NULL,
      diff JSONB,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
    );
    
    CREATE TABLE IF NOT EXISTS notifications (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      severity VARCHAR(16) NOT NULL,
      message_vi TEXT NOT NULL,
      target_user_id VARCHAR(128),
      dismissed INTEGER DEFAULT 0 NOT NULL,
      auto_dismiss_ms INTEGER DEFAULT 5000 NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL
    );
    
    CREATE TABLE IF NOT EXISTS qstash_events (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      event_type VARCHAR(64) NOT NULL,
      payload JSONB NOT NULL,
      qstash_message_id VARCHAR(256),
      status VARCHAR(16) DEFAULT 'pending' NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
      processed_at TIMESTAMP WITH TIME ZONE
    );
    
    CREATE TABLE IF NOT EXISTS document_statuses (
      code VARCHAR(32) PRIMARY KEY,
      label_vi VARCHAR(64) NOT NULL,
      badge_color VARCHAR(32) NOT NULL,
      badge_text_color VARCHAR(32) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      username VARCHAR(64) UNIQUE NOT NULL,
      password_hash VARCHAR(256) NOT NULL,
      full_name VARCHAR(256) NOT NULL,
      employee_code VARCHAR(32) UNIQUE NOT NULL,
      email VARCHAR(256),
      role VARCHAR(64) NOT NULL,
      status VARCHAR(16) DEFAULT 'active' NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW() NOT NULL,
      deleted_at TIMESTAMP WITH TIME ZONE
    );
  `)
  
  const statusCount = await client.query('SELECT COUNT(*) FROM document_statuses')
  if (parseInt((statusCount.rows[0] as any).count, 10) === 0) {
    await client.exec(`
      INSERT INTO document_statuses (code, label_vi, badge_color, badge_text_color) VALUES
      ('ACTIVE', 'Đang hoạt động', '#dcfce7', '#166534'),
      ('INACTIVE', 'Ngừng hoạt động', '#fee2e2', '#991b1b'),
      ('DRAFT', 'Bản nháp', '#f3f4f6', '#374151'),
      ('PENDING', 'Chờ xử lý', '#fef9c3', '#854d0e');
    `)
  }
}
