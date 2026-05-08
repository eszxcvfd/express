import apiClient from './client'
import { z } from 'zod'
import { AuditEntrySchema } from '@wms/shared'

export type AuditLogResponse = z.infer<typeof AuditEntrySchema>

export interface AuditLogListResponse {
  ok: boolean
  data: AuditLogResponse[]
  meta: {
    total: number
    page: number
    limit: number
  }
}

export const listAuditLogsApi = async (
  page = 1, 
  limit = 50, 
  filters: { actorId?: string; actionType?: string; dateFrom?: string; dateTo?: string } = {}
) => {
  const params = new URLSearchParams({
    page: page.toString(),
    limit: limit.toString(),
    ...filters
  })
  const response = await apiClient.get<AuditLogListResponse>(`/api/v1/audit?${params.toString()}`)
  return response.data
}
