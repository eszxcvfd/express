import { db } from '../db'
import { documentStatuses } from '../db/schema'
import { asc } from 'drizzle-orm'
import { redis } from '../lib/redis'

const CACHE_KEY = 'list-cache:document_statuses:all'
const CACHE_TTL = 300 // 5 minutes

export class StatusService {
  async listStatuses() {
    // 1. Try cache
    try {
      const cached = await redis.get(CACHE_KEY)
      if (cached) {
        return typeof cached === 'string' ? JSON.parse(cached) : cached
      }
    } catch (err) {
      console.warn('Redis cache read failed:', err)
    }

    // 2. DB miss
    const statuses = await db.query.documentStatuses.findMany({
      orderBy: [asc(documentStatuses.code)],
    })

    // 3. Set cache
    try {
      await redis.set(CACHE_KEY, JSON.stringify(statuses), { ex: CACHE_TTL })
    } catch (err) {
      console.warn('Redis cache write failed:', err)
    }

    return statuses
  }
}

export const statusService = new StatusService()
