import 'dotenv/config'
import { db } from './index'
import { documentStatuses } from './schema'
import { DOCUMENT_STATUSES } from '@wms/shared'

async function seed() {
  console.log('Seeding document statuses...')
  
  const statuses = Object.values(DOCUMENT_STATUSES)
  
  for (const status of statuses) {
    await db.insert(documentStatuses).values({
      code: status.code,
      labelVi: status.labelVi,
      badgeColor: status.badgeColor,
      badgeTextColor: status.badgeTextColor,
    }).onConflictDoUpdate({
      target: documentStatuses.code,
      set: {
        labelVi: status.labelVi,
        badgeColor: status.badgeColor,
        badgeTextColor: status.badgeTextColor,
      }
    })
  }
  
  console.log('Seeding complete.')
}

seed().catch((err) => {
  console.error('Seed failed:', err)
  process.exit(1)
})
