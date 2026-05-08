import 'dotenv/config'
import { db, bootstrap } from '../db'
import { users } from '../db/schema'

async function run() {
  await bootstrap()
  const allUsers = await db.select().from(users)
  console.log('All users in DB:', allUsers.map((u: any) => ({ id: u.id, username: u.username, role: u.role })))
}

run().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1) })
