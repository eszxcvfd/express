import apiClient from './client'

export interface ImportRequest {
  id: string
  requestCode: string
  planId: string
  planCode: string | null
  status: string
  warehouseDirectorActorId: string | null
  warehouseDirectorActedAt: string | null
  warehouseDirectorNote: string | null
  createdAt: string
  updatedAt: string
}

export interface ImportRequestItem {
  id: string
  productId: string
  productName: string | null
  supplierId: string
  supplierName: string | null
  quantity: number
  expectedPrice: number
  notes: string | null
}

export interface ImportRequestDetail {
  id: string
  requestCode: string
  planId: string
  status: string
  warehouseDirectorActorId: string | null
  warehouseDirectorActedAt: string | null
  warehouseDirectorNote: string | null
  createdAt: string
  updatedAt: string
  items: ImportRequestItem[]
  plan?: {
    planCode: string
    expectedDate: string
    periodNote: string | null
    warehouseId: string
    creatorName: string | null
  }
}

export async function fetchImportRequests(params: {
  status?: string
  limit?: number
  offset?: number
} = {}) {
  const q = new URLSearchParams()
  if (params.status) q.set('status', params.status)
  q.set('limit', String(params.limit ?? 20))
  q.set('offset', String(params.offset ?? 0))
  const res = await apiClient.get<{ ok: boolean; data: { requests: ImportRequest[]; total: number } }>(
    `/api/v1/import-requests?${q}`
  )
  return res.data.data
}

export async function fetchImportRequestDetail(id: string): Promise<ImportRequestDetail> {
  const res = await apiClient.get<{ ok: boolean; data: ImportRequestDetail }>(
    `/api/v1/import-requests/${id}`
  )
  return res.data.data
}

export async function approveImportRequest(id: string) {
  const res = await apiClient.post<{ ok: boolean; data: ImportRequest }>(
    `/api/v1/import-requests/${id}/approve`
  )
  return res.data.data
}

export async function rejectImportRequest(id: string, reason: string) {
  const res = await apiClient.post<{ ok: boolean; data: ImportRequest }>(
    `/api/v1/import-requests/${id}/reject`,
    { reason }
  )
  return res.data.data
}
