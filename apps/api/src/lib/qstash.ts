import { Client } from '@upstash/qstash'

const token = process.env.QSTASH_TOKEN

if (!token) {
  throw new Error('QSTASH_TOKEN must be set')
}

export const qstashClient = new Client({
  token,
})
