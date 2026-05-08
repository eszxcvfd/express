import apiClient from './client'

export async function listStorageLocations(warehouseId: string) {
  const q = new URLSearchParams({ warehouseId })
  const res = await apiClient.get<{ ok: boolean; data: any[] }>(`/api/v1/storage-locations?${q}`)
  return res.data.data
}
