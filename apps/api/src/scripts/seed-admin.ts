import 'dotenv/config';
import { db, bootstrap } from '../db';
import { users } from '../db/schema';
import { eq } from 'drizzle-orm';
import bcrypt from 'bcryptjs';

async function seedAdmin() {
  await bootstrap();
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  const fullName = process.env.ADMIN_FULL_NAME;
  const employeeCode = process.env.ADMIN_EMPLOYEE_CODE;
  const email = process.env.ADMIN_EMAIL;

  if (!username || !password || !fullName || !employeeCode) {
    console.error('Lỗi: Thiếu thông tin ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_FULL_NAME, hoặc ADMIN_EMPLOYEE_CODE trong .env');
    process.exit(1);
  }

  try {
    const existing = await db.query.users.findFirst({
      where: eq(users.username, username)
    });

    if (existing) {
      console.log(`Tài khoản Admin đã tồn tại: ${username}`);
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    await db.insert(users).values({
      username,
      passwordHash,
      fullName,
      employeeCode,
      email,
      role: 'system_administrator',
      status: 'active'
    });

    console.log(`Đã tạo tài khoản Admin thành công: ${username}`);
  } catch (error) {
    console.error('Lỗi khi seed Admin:', error);
    process.exit(1);
  }
}

seedAdmin().then(() => {
  console.log('Seed hoàn tất.');
  process.exit(0);
});
