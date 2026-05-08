import { config } from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

// Load environment variables from the api package directory
const envFile = process.env.NODE_ENV === 'test' ? '.env.test' : '.env'
const envPath = path.resolve(__dirname, '..', envFile)


config({ path: envPath })

// Verify critical variables
if (process.env.NODE_ENV === 'test') {
  // Silent in test
}
