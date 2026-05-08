import app from './index'
import { serve } from '@hono/node-server'
import { bootstrap } from './db'

const port = Number(process.env.API_PORT) || 3000

async function start() {
  await bootstrap()
  console.info(`Server is running on port ${port}`)
  
  serve({
    fetch: app.fetch,
    port,
  })
}


start().catch(console.error)

