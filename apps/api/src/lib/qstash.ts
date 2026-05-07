import { Client } from '@upstash/qstash'

const token = process.env.QSTASH_TOKEN

let qstashClient: any

if (!token || token.includes('dummy')) {
  console.log('Using Mock QStash Client')
  qstashClient = {
    publishJSON: async () => ({ messageId: 'mock-msg-id' }),
    // Add other methods if needed
  }
} else {
  qstashClient = new Client({
    token,
  })
}

export { qstashClient }
