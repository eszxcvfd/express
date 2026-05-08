import apiClient from './client'

export async function getStatusHistory(entityType: string, entityId: string) {
  const res = await apiClient.get<{ ok: boolean; data: { history: any[] } }>(`/api/v1/status-history?entityType=${entityType}&entityId=${entityId}`)
  return res.data.data
}
