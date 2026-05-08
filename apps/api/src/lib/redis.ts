import { Redis } from '@upstash/redis'

const url = process.env.UPSTASH_REDIS_REST_URL
const token = process.env.UPSTASH_REDIS_REST_TOKEN

let redis: any

if (!url || !token || url.includes('dummy')) {
  console.log('Using Mock Redis (In-Memory)')
  const store = new Map<string, string>()
  redis = {
    get: async (key: string) => store.get(key) || null,
    set: async (key: string, value: string, _options?: any) => {
      store.set(key, value)
      return 'OK'
    },
    del: async (...keys: string[]) => {
      let count = 0
      for (const key of keys) {
        if (store.has(key)) {
          store.delete(key)
          count++
        }
      }
      return count
    },
  }
} else {
  redis = new Redis({
    url,
    token,
  })
}

export { redis }
