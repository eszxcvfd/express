import { setDefaultResultOrder } from 'dns'
setDefaultResultOrder('ipv4first')

import app from './index'
import { serve } from '@hono/node-server'
import { bootstrap } from './db'
import { execSync } from 'child_process'
import net from 'net'

const port = Number(process.env.API_PORT) || 3000

function isPortInUse(p: number): Promise<boolean> {
  return new Promise((resolve) => {
    const s = net.createServer()
    s.once('error', () => resolve(true))
    s.once('listening', () => { s.close(); resolve(false) })
    s.listen(p)
  })
}

async function start() {
  // Kill any stale process holding the port (happens with tsx watch "Rerunning" mode)
  if (await isPortInUse(port)) {
    console.info(`[dev] Port ${port} in use — killing stale process...`)
    try { execSync(`fuser -k ${port}/tcp`, { stdio: 'ignore' }) } catch {}
    // Give the OS time to release the socket
    await new Promise((r) => setTimeout(r, 500))
  }

  await bootstrap()

  serve({ fetch: app.fetch, port })

  console.info(`Server is running on port ${port}`)
}

start().catch(console.error)
