import apiClient from './client'

export interface PurchaseOrder {
  id: string
  orderCode: string
  requestId: string
  supplierId: string
  supplierName: string | null
  status: string
  sentAt: string | null
  cancelledAt: string | null
  createdAt: string
  updatedAt: string
}

export interface PurchaseOrderItem {
  id: string
  productId: string
  productName: string | null
  quantity: number
  unitPrice: number
  subtotal: number
}

export interface PurchaseOrderDetail extends PurchaseOrder {
  items: PurchaseOrderItem[]
  supplier: { id: string; name: string; email?: string; phone?: string } | null
  warehouseId?: string
}

export interface FetchOrdersParams {
  status?: string
  supplierId?: string
  limit?: number
  offset?: number
}

export async function fetchPurchaseOrders(params: FetchOrdersParams = {}) {
  const query = new URLSearchParams()
  if (params.status) query.set('status', params.status)
  if (params.supplierId) query.set('supplierId', params.supplierId)
  query.set('limit', String(params.limit ?? 20))
  query.set('offset', String(params.offset ?? 0))
  const res = await apiClient.get<{ ok: boolean; data: { orders: PurchaseOrder[]; total: number } }>(
    `/api/v1/purchase-orders?${query}`
  )
  return res.data.data
}

export async function fetchPurchaseOrderDetail(id: string) {
  const res = await apiClient.get<{ ok: boolean; data: PurchaseOrderDetail }>(
    `/api/v1/purchase-orders/${id}`
  )
  return res.data.data
}

export async function recordSupplierResponse(id: string, data: { hasStock: boolean; responseNote?: string }) {
  const res = await apiClient.post<{ ok: boolean; data: any }>(
    `/api/v1/purchase-orders/${id}/record-response`,
    data
  )
  return res.data.data
}

export async function cancelPurchaseOrder(id: string, reason: string) {
  const res = await apiClient.post<{ ok: boolean; data: any }>(
    `/api/v1/purchase-orders/${id}/cancel`,
    { reason }
  )
  return res.data.data
}

export async function sendPurchaseOrder(id: string) {
  const res = await apiClient.post<{ ok: boolean; data: any }>(
    `/api/v1/purchase-orders/${id}/send`
  )
  return res.data.data
}

