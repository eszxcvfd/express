import type { ConfirmWarehouseInInput, CreateGrInput, InspectInput, ResolveDefectInput, StartReceivingInput } from '@wms/shared'
import apiClient from './client'

export async function listGoodsReceipts(params: { status?: string; statuses?: string[]; warehouseId?: string; purchaseOrderId?: string; limit?: number; offset?: number } = {}) {
  const q = new URLSearchParams()
  if (params.statuses && params.statuses.length > 0) q.set('statuses', params.statuses.join(','))
  else if (params.status) q.set('status', params.status)
  if (params.warehouseId) q.set('warehouseId', params.warehouseId)
  if (params.purchaseOrderId) q.set('purchaseOrderId', params.purchaseOrderId)
  q.set('limit', String(params.limit ?? 100))
  q.set('offset', String(params.offset ?? 0))
  const res = await apiClient.get<{ ok: boolean; data: { receipts: any[]; total: number } }>(`/api/v1/goods-receipts?${q}`)
  return res.data.data
}

export async function getGoodsReceiptDetail(id: string) {
  const res = await apiClient.get<{ ok: boolean; data: any }>(`/api/v1/goods-receipts/${id}`)
  return res.data.data
}

export async function getLabels(id: string) {
  const res = await apiClient.get<{ ok: boolean; data: any }>(`/api/v1/goods-receipts/${id}/labels`)
  return res.data.data
}

export async function startReceiving(body: StartReceivingInput) {
  const res = await apiClient.post<{ ok: boolean; data: any }>('/api/v1/goods-receipts/start-receiving', body)
  return res.data.data
}

export async function inspect(id: string, body: InspectInput) {
  const res = await apiClient.post<{ ok: boolean; data: any }>(`/api/v1/goods-receipts/${id}/inspect`, body)
  return res.data.data
}

export async function handleDefect(id: string) {
  const res = await apiClient.post<{ ok: boolean; data: any }>(`/api/v1/goods-receipts/${id}/handle-defect`)
  return res.data.data
}

export async function resolveDefect(id: string, body: ResolveDefectInput) {
  const res = await apiClient.post<{ ok: boolean; data: any }>(`/api/v1/goods-receipts/${id}/resolve-defect`, body)
  return res.data.data
}

export async function sign(id: string) {
  const res = await apiClient.post<{ ok: boolean; data: any }>(`/api/v1/goods-receipts/${id}/sign`)
  return res.data.data
}

export async function createGr(id: string, body: CreateGrInput, force = false) {
  const q = force ? '?force=true' : ''
  const res = await apiClient.post<{ ok: boolean; data: any }>(`/api/v1/goods-receipts/${id}/create-gr${q}`, body)
  return res.data.data
}

export async function confirmLabels(id: string) {
  const res = await apiClient.post<{ ok: boolean; data: any }>(`/api/v1/goods-receipts/${id}/confirm-labels`)
  return res.data.data
}

export async function completeInspection(id: string) {
  const res = await apiClient.post<{ ok: boolean; data: any }>(`/api/v1/goods-receipts/${id}/complete-inspection`)
  return res.data.data
}

export async function startWarehousing(id: string) {
  const res = await apiClient.post<{ ok: boolean; data: any }>(`/api/v1/goods-receipts/${id}/start-warehousing`)
  return res.data.data
}

export async function confirmWarehouseIn(id: string, body: ConfirmWarehouseInInput) {
  const res = await apiClient.post<{ ok: boolean; data: any }>(`/api/v1/goods-receipts/${id}/confirm-warehouse-in`, body)
  return res.data.data
}
