import { z } from 'zod'

export const DocumentStatusSchema = z.object({
  code: z.string(),
  labelVi: z.string(),
  badgeColor: z.string(),
  badgeTextColor: z.string(),
})

export const DOCUMENT_STATUSES = {
  ACTIVE: {
    code: 'ACTIVE',
    labelVi: 'Đang hoạt động',
    badgeColor: '#16a34a',
    badgeTextColor: '#ffffff',
  },
  INACTIVE: {
    code: 'INACTIVE',
    labelVi: 'Ngừng hoạt động',
    badgeColor: '#dc2626',
    badgeTextColor: '#ffffff',
  },
  DRAFT: {
    code: 'DRAFT',
    labelVi: 'Bản nháp',
    badgeColor: '#4b5563',
    badgeTextColor: '#ffffff',
  },
  PENDING: {
    code: 'PENDING',
    labelVi: 'Chờ duyệt',
    badgeColor: '#ca8a04',
    badgeTextColor: '#ffffff',
  },
} as const
