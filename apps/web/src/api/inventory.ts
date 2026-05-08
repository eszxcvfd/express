import apiClient from './client'

export async function listInventory(params: { warehouseId?: string; productId?: string } = {}) {
  const q = new URLSearchParams()
  if (params.warehouseId) q.set('warehouseId', params.warehouseId)
  if (params.productId) q.set('productId', params.productId)
  const res = await apiClient.get<{ ok: boolean; data: any[] }>(`/api/v1/inventory?${q}`)
  return res.data.data
}

export async function listInventoryMovements(params: {
  warehouseId?: string
  productId?: string
  receiptId?: string
  limit?: number
  offset?: number
} = {}) {
  const q = new URLSearchParams()
  if (params.warehouseId) q.set('warehouseId', params.warehouseId)
  if (params.productId) q.set('productId', params.productId)
  if (params.receiptId) q.set('receiptId', params.receiptId)
  q.set('limit', String(params.limit ?? 20))
  q.set('offset', String(params.offset ?? 0))
  const res = await apiClient.get<{ ok: boolean; data: any[] }>(`/api/v1/inventory/movements?${q}`)
  return res.data.data
}
