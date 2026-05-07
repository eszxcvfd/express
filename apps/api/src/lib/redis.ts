import { Redis } from '@upstash/redis'

const url = process.env.UPSTASH_REDIS_REST_URL
const token = process.env.UPSTASH_REDIS_REST_TOKEN

let redis: any

if (!url || !token || url.includes('dummy')) {
  console.log('Using Mock Redis')
  redis = {
    get: async () => null,
    set: async () => 'OK',
    del: async () => 1,
    // Add other methods if needed
  }
} else {
  redis = new Redis({
    url,
    token,
  })
}

export { redis }
