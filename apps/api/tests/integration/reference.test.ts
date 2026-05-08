import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import app from '../../src/index'
import { bootstrap, db } from '../../src/db'
import { products, suppliers, warehouses, users } from '../../src/db/schema'
import { signAccessToken } from '../../src/lib/jwt'
import { redis } from '../../src/lib/redis'

describe('Reference Data Routes Integration', () => {
  let qualityToken = ''
  let accountingToken = ''
  let qualityId = ''
  let accountingId = ''

  beforeAll(async () => {
    process.env.NODE_ENV = 'test'
    await bootstrap()
  })

  beforeEach(async () => {
    await db.delete(products)
    await db.delete(suppliers)
    await db.delete(warehouses)
    await db.delete(users)

    const [q] = await db.insert(users).values({ username: 'qref', passwordHash: 'hash', fullName: 'Q Ref', employeeCode: 'QREF', role: 'quality_management_staff' }).returning()
    const [a] = await db.insert(users).values({ username: 'aref', passwordHash: 'hash', fullName: 'A Ref', employeeCode: 'AREF', role: 'accounting_staff' }).returning()
    qualityId = q.id
    accountingId = a.id

    qualityToken = await signAccessToken(qualityId, 'qref', 'Q Ref', 'quality_management_staff')
    accountingToken = await signAccessToken(accountingId, 'aref', 'A Ref', 'accounting_staff')
    await redis.set(`session:active:${qualityId}`, '1')
    await redis.set(`session:active:${accountingId}`, '1')

    await db.insert(warehouses).values({ id: 'wh-ref-1', name: 'WH Ref', code: 'WHR' })
    await db.insert(suppliers).values({ id: 'sup-ref-1', name: 'Sup Ref' })
    await db.insert(products).values({ id: 'prod-ref-1', name: 'Prod Ref', sku: 'PR1', category: 'C', unit: 'cai', price: 100 })
  })

  it('should allow quality_management_staff to view products', async () => {
    const res = await app.request('/api/v1/products', { headers: { Authorization: `Bearer ${qualityToken}` } })
    expect(res.status).toBe(200)
  })

  it('should allow accounting_staff to view products', async () => {
    const res = await app.request('/api/v1/products', { headers: { Authorization: `Bearer ${accountingToken}` } })
    expect(res.status).toBe(200)
  })

  it('should allow quality_management_staff to view suppliers', async () => {
    const res = await app.request('/api/v1/suppliers', { headers: { Authorization: `Bearer ${qualityToken}` } })
    expect(res.status).toBe(200)
  })

  it('should allow quality_management_staff to view warehouses', async () => {
    const res = await app.request('/api/v1/warehouses', { headers: { Authorization: `Bearer ${qualityToken}` } })
    expect(res.status).toBe(200)
  })
})
