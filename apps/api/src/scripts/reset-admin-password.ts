import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { db, bootstrap } from '../db'
import { users } from '../db/schema'
import { eq } from 'drizzle-orm'

async function run() {
  await bootstrap()
  const hash = await bcrypt.hash('admin123', 10)
  const result = await db
    .update(users)
    .set({ passwordHash: hash })
    .where(eq(users.username, 'admin'))
    .returning()
  if (result.length === 0) {
    console.log('Không tìm thấy user admin')
  } else {
    console.log('Đã reset password cho:', result[0].username, '/', result[0].role)
  }
}

run().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1) })
