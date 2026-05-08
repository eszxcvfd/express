import apiClient from './client'

// --- Types ---

export interface ImportPlan {
  id: string
  planCode: string
  qualityStaffId: string
  creatorName: string | null
  warehouseId: string
  expectedDate: string
  periodNote: string | null
  status: string
  createdAt: string
  updatedAt: string
}

export interface ImportPlanItem {
  id: string
  planId: string
  productId: string
  productName: string | null
  supplierId: string
  supplierName: string | null
  quantity: number
  expectedPrice: number
  notes: string | null
}

export interface ImportPlanDetail {
  plan: ImportPlan
  items: ImportPlanItem[]
}

export interface Product {
  id: string
  name: string
  sku: string
  unit: string
  price: number
}

export interface Supplier {
  id: string
  name: string
  code?: string | null
  contactName?: string | null
  phone?: string | null
}

export interface Warehouse {
  id: string
  name: string
  code: string
}

export interface SupplierProduct {
  productId: string
  productName: string
  sku: string
  unit: string
  priceAtSupplier: number
}

export interface CreatePlanItem {
  productId: string
  supplierId: string
  quantity: number
  expectedPrice: number
  notes?: string
}

export interface CreatePlanPayload {
  warehouseId: string
  expectedDate: string
  periodNote?: string
  items: CreatePlanItem[]
}

// --- API calls ---

export async function fetchImportPlans(params: {
  status?: string
  search?: string
  limit?: number
  offset?: number
} = {}) {
  const q = new URLSearchParams()
  if (params.status) q.set('status', params.status)
  if (params.search) q.set('search', params.search)
  q.set('limit', String(params.limit ?? 20))
  q.set('offset', String(params.offset ?? 0))
  const res = await apiClient.get<{ ok: boolean; data: { plans: ImportPlan[]; total: number } }>(
    `/api/v1/import-plans?${q}`
  )
  return res.data.data
}

export async function fetchImportPlanDetail(id: string): Promise<ImportPlanDetail> {
  const res = await apiClient.get<{ ok: boolean; data: ImportPlanDetail }>(
    `/api/v1/import-plans/${id}`
  )
  return res.data.data
}

export async function createImportPlan(payload: CreatePlanPayload) {
  const res = await apiClient.post<{ ok: boolean; data: { plan: ImportPlan } }>(
    '/api/v1/import-plans',
    payload
  )
  return res.data.data
}

export async function submitImportPlan(id: string) {
  const res = await apiClient.post<{ ok: boolean; data: { plan: ImportPlan } }>(
    `/api/v1/import-plans/${id}/submit`
  )
  return res.data.data
}

export async function approveImportPlan(id: string) {
  const res = await apiClient.post<{ ok: boolean; data: { plan: ImportPlan; request: unknown } }>(
    `/api/v1/import-plans/${id}/approve`
  )
  return res.data.data
}

export async function rejectImportPlan(id: string, reason: string) {
  const res = await apiClient.post<{ ok: boolean; data: { plan: ImportPlan } }>(
    `/api/v1/import-plans/${id}/reject`,
    { reason }
  )
  return res.data.data
}

// --- Reference data ---

export async function fetchProducts(): Promise<Product[]> {
  const res = await apiClient.get<{ ok: boolean; data: Product[] }>('/api/v1/products')
  return res.data.data
}

export async function fetchSuppliers(): Promise<Supplier[]> {
  const res = await apiClient.get<{ ok: boolean; data: Supplier[] }>('/api/v1/suppliers')
  return res.data.data
}

export async function fetchWarehouses(): Promise<Warehouse[]> {
  const res = await apiClient.get<{ ok: boolean; data: Warehouse[] }>('/api/v1/warehouses')
  return res.data.data
}

export async function fetchSupplierProducts(supplierId: string): Promise<SupplierProduct[]> {
  const res = await apiClient.get<{ ok: boolean; data: SupplierProduct[] }>(
    `/api/v1/suppliers/${supplierId}/products`
  )
  return res.data.data
}
