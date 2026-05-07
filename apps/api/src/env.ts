import { config } from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Load environment variables from the api package directory
const envFile = process.env.NODE_ENV === 'test' ? '.env.test' : '.env'
const envPath = path.resolve(__dirname, '..', envFile)

console.log(`[ENV] Loading environment from ${envPath}`)
config({ path: envPath })

// Verify critical variables
if (process.env.NODE_ENV === 'test') {
  console.log('[ENV] Test environment detected')
  console.log(`[ENV] QSTASH_TOKEN: ${process.env.QSTASH_TOKEN?.substring(0, 5)}...`)
  console.log(`[ENV] DATABASE_URL: ${process.env.DATABASE_URL?.substring(0, 20)}...`)
}
