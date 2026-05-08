import { describe, it, expect, beforeAll } from 'vitest';
import { db, bootstrap } from '../../src/db';
import { sql } from 'drizzle-orm';

describe('Database Schema Integration', () => {
  beforeAll(async () => {
    // Force test environment to use in-memory PGlite
    process.env.NODE_ENV = 'test';
    // Ensure DATABASE_URL is not set to bypass Neon
    process.env.DATABASE_URL = '';
    await bootstrap();
  });

  it('should have users table created after bootstrap', async () => {
    const result = await db.execute(sql`
      SELECT tablename 
      FROM pg_catalog.pg_tables 
      WHERE schemaname = 'public' AND tablename = 'users'
    `);
    expect(result.rows.length).toBe(1);
  });

  it('should have correct columns in users table', async () => {
    const columns = await db.execute(sql`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'users'
    `);
    
    const columnNames = columns.rows.map((r: any) => r.column_name);
    
    const expectedColumns = [
      'id',
      'username',
      'password_hash',
      'full_name',
      'employee_code',
      'email',
      'role',
      'status',
      'created_at',
      'updated_at',
      'deleted_at'
    ];

    expectedColumns.forEach(col => {
      expect(columnNames).toContain(col);
    });
  });

  it('should enforce unique constraints on username and employee_code', async () => {
    // This test will fail later if we don't implement the UNIQUE constraint in SQL
    // But for now it just checks table existence/columns
    const indexes = await db.execute(sql`
      SELECT indexname, indexdef
      FROM pg_indexes
      WHERE tablename = 'users'
    `);
    
    const indexDefs = indexes.rows.map((r: any) => r.indexdef);
    expect(indexDefs.some(def => def.includes('UNIQUE') && def.includes('username'))).toBe(true);
    expect(indexDefs.some(def => def.includes('UNIQUE') && def.includes('employee_code'))).toBe(true);
  });
});
