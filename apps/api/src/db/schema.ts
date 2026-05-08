import { pgTable, uuid, varchar, integer, boolean, timestamp, text, jsonb } from 'drizzle-orm/pg-core'

export const modules = pgTable('modules', {
  id: uuid('id').primaryKey().defaultRandom(),
  slug: varchar('slug', { length: 64 }).unique().notNull(),
  displayNameVi: varchar('display_name_vi', { length: 128 }).notNull(),
  navOrder: integer('nav_order').default(0).notNull(),
  enabled: integer('enabled').default(1).notNull(),
  routePath: varchar('route_path', { length: 256 }).notNull(),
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
