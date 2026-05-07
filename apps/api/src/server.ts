import app from './index'
import { serve } from '@hono/node-server'

const port = Number(process.env.API_PORT) || 3000

console.log(`Server is running on port ${port}`)

serve({
  fetch: app.fetch,
  port,
})
