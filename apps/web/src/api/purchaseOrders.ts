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

// Phase 7 stubs
export async function recordSupplierResponse(_id: string, _data: { hasStock: boolean; responseNote?: string }) {
  // TODO: Phase 7-US5
}

export async function cancelPurchaseOrder(_id: string, _reason: string) {
  // TODO: Phase 7-US5
}
