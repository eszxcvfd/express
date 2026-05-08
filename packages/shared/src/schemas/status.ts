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
  WAITING_RECEIVING: {
    code: 'WAITING_RECEIVING',
    labelVi: 'Chờ tiếp nhận hàng',
    badgeColor: '#7c3aed',
    badgeTextColor: '#ffffff',
  },
  UNDER_INSPECTION: {
    code: 'UNDER_INSPECTION',
    labelVi: 'Đang kiểm tra hàng',
    badgeColor: '#0284c7',
    badgeTextColor: '#ffffff',
  },
  INSPECTION_PASSED: {
    code: 'INSPECTION_PASSED',
    labelVi: 'Hàng đạt yêu cầu',
    badgeColor: '#16a34a',
    badgeTextColor: '#ffffff',
  },
  HAS_DEFECTS: {
    code: 'HAS_DEFECTS',
    labelVi: 'Có sai sót',
    badgeColor: '#dc2626',
    badgeTextColor: '#ffffff',
  },
  PROCESSING_WITH_SUPPLIER: {
    code: 'PROCESSING_WITH_SUPPLIER',
    labelVi: 'Đang xử lý với NCC',
    badgeColor: '#ea580c',
    badgeTextColor: '#ffffff',
  },
  SIGNED: {
    code: 'SIGNED',
    labelVi: 'Đã ký nhận',
    badgeColor: '#16a34a',
    badgeTextColor: '#ffffff',
  },
  GR_CREATED: {
    code: 'GR_CREATED',
    labelVi: 'Đã tạo phiếu nhập kho',
    badgeColor: '#0d9488',
    badgeTextColor: '#ffffff',
  },
  LABELS_PRINTED: {
    code: 'LABELS_PRINTED',
    labelVi: 'Đã dán decal',
    badgeColor: '#0d9488',
    badgeTextColor: '#ffffff',
  },
  PENDING_WAREHOUSE_IN: {
    code: 'PENDING_WAREHOUSE_IN',
    labelVi: 'Chờ vận hành kho nhập kho',
    badgeColor: '#7c3aed',
    badgeTextColor: '#ffffff',
  },
  WAREHOUSING: {
    code: 'WAREHOUSING',
    labelVi: 'Đang nhập kho',
    badgeColor: '#0284c7',
    badgeTextColor: '#ffffff',
  },
  COMPLETED: {
    code: 'COMPLETED',
    labelVi: 'Hoàn thành',
    badgeColor: '#16a34a',
    badgeTextColor: '#ffffff',
  },
  WAITING_PERIOD: {
    code: 'WAITING_PERIOD',
    labelVi: 'Chờ đến kỳ nhập hàng',
    badgeColor: '#4b5563',
    badgeTextColor: '#ffffff',
  },
  RECEIVED: {
    code: 'RECEIVED',
    labelVi: 'Đã nhận hàng',
    badgeColor: '#16a34a',
    badgeTextColor: '#ffffff',
  },
} as const
