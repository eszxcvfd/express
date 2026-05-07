import { Context, Next } from 'hono'
import { Receiver } from '@upstash/qstash'

const currentKey = process.env.QSTASH_CURRENT_SIGNING_KEY
const nextKey = process.env.QSTASH_NEXT_SIGNING_KEY

if (!currentKey || !nextKey) {
  throw new Error('QSTASH_CURRENT_SIGNING_KEY and QSTASH_NEXT_SIGNING_KEY must be set')
}

const receiver = new Receiver({
  currentSigningKey: currentKey,
  nextSigningKey: nextKey,
})

export const qstashVerifyMiddleware = async (c: Context, next: Next) => {
  const signature = c.req.header('Upstash-Signature')
  
  if (!signature) {
    return c.json({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Missing QStash signature' } }, 401)
  }
  
  const body = await c.req.raw.clone().text()
  
  try {
    const isValid = await receiver.verify({
      signature,
      body,
    })
    
    if (!isValid) {
      throw new Error('Invalid signature')
    }
    
    // Reset body for next handlers if needed
    // In Hono, c.req.text() consumes the body, so we might need to find a way to re-provide it or just parse it here.
    c.set('qstashPayload', JSON.parse(body))
    
    await next()
  } catch (err) {
    return c.json({ ok: false, error: { code: 'UNAUTHORIZED', message: 'Invalid QStash signature' } }, 401)
  }
}
