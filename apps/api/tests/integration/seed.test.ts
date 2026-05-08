import 'dotenv/config';
import { describe, it, expect, beforeEach } from 'vitest';
import { db, bootstrap } from '../../src/db';
import { users } from '../../src/db/schema';
import { eq } from 'drizzle-orm';
import app from '../../src/index';
import bcrypt from 'bcryptjs';

async function runSeed() {
  const username = process.env.ADMIN_USERNAME!;
  const password = process.env.ADMIN_PASSWORD!;
  const fullName = process.env.ADMIN_FULL_NAME!;
  const employeeCode = process.env.ADMIN_EMPLOYEE_CODE!;

  const passwordHash = await bcrypt.hash(password, 10);
  await db.insert(users).values({
    username,
    passwordHash,
    fullName,
    employeeCode,
    role: 'system_administrator',
    status: 'active'
  });
}

describe('Admin Seed Integration', () => {
  beforeEach(async () => {
    await bootstrap();
    // Clear users to ensure clean state
    await db.delete(users);
    await runSeed();
  });

  it('should create a system_administrator via seed script', async () => {
    const username = process.env.ADMIN_USERNAME!;
    const existing = await db.query.users.findFirst({
      where: eq(users.username, username)
    });
    expect(existing).toBeDefined();
    expect(existing?.role).toBe('system_administrator');
  });

  it('should allow the seeded admin to login', async () => {
    const res = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: process.env.ADMIN_USERNAME!,
        password: process.env.ADMIN_PASSWORD!
      })
    });

    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.ok).toBe(true);
    expect(body.data.user.role).toBe('system_administrator');
  });
});
