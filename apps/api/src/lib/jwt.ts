import * as jose from 'jose'
import { redis } from './redis'
import fs from 'fs/promises'
import path from 'path'
import { randomUUID } from 'node:crypto'

const issuer = process.env.JWT_ISSUER || 'wms-api'

const keysCache: Record<string, string> = {}

async function loadKey(envVar: string): Promise<string> {
  if (keysCache[envVar]) {
    return keysCache[envVar]
  }

  const filePath = process.env[envVar]
  if (!filePath) {
    throw new Error(`Environment variable ${envVar} is not set`)
  }
  const absolutePath = path.resolve(filePath)
  
  try {
    const key = await fs.readFile(absolutePath, 'utf8')
    keysCache[envVar] = key
    return key
  } catch (err) {
    throw new Error(`Key file not found or unreadable at ${absolutePath}`)
  }
}

export async function signAccessToken(userId: string, username: string, fullName: string, role: string, supplierId?: string | null) {
  const privateKey = await loadKey('JWT_PRIVATE_KEY_PATH')
  const alg = 'RS256'
  const jti = randomUUID()
  
  const pk = await jose.importPKCS8(privateKey, alg)
  
  return await new jose.SignJWT({ username, fullName, role, supplierId })
    .setProtectedHeader({ alg })
    .setIssuedAt()
    .setIssuer(issuer)
    .setSubject(userId)
    .setJti(jti)
    .setExpirationTime('1h') // Token absolute expiry (sliding window handled by Redis)
    .sign(pk)
}

export async function verifyToken(token: string) {
  const publicKey = await loadKey('JWT_PUBLIC_KEY_PATH')
  const alg = 'RS256'
  const pk = await jose.importSPKI(publicKey, alg)
  
  const { payload } = await jose.jwtVerify(token, pk, {
    issuer,
  })
  
  return payload
}

export async function addToBlocklist(jti: string, remainingTtl: number) {
  await redis.set(`blocklist:${jti}`, '1', { ex: remainingTtl })
}

export async function isBlocklisted(jti: string) {
  const val = await redis.get(`blocklist:${jti}`)
  return !!val
}
