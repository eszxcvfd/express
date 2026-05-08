import { z } from 'zod';

// ---------------------------------------------------------------------------
// Status enums (varchar approach — no native PG enums)
// ---------------------------------------------------------------------------

export const IMPORT_PLAN_STATUSES = [
  'DRAFT',
  'PENDING_ACCOUNTING',
  'ACCOUNTING_APPROVED',
  'ACCOUNTING_REJECTED',
] as const;

export const IMPORT_REQUEST_STATUSES = [
  'PENDING_WAREHOUSE_DIRECTOR',
  'WAREHOUSE_DIRECTOR_APPROVED',
  'WAREHOUSE_DIRECTOR_REJECTED',
] as const;

export const PURCHASE_ORDER_STATUSES = [
  'WAITING_PERIOD',
  'WAITING_RECEIVING',
  'RECEIVED',
  'SENT_TO_SUPPLIER',
  'SUPPLIER_CONFIRMED_AVAILABLE',
  'SUPPLIER_CONFIRMED_UNAVAILABLE',
  'CANCELLED',
] as const;

export const STATUS_HISTORY_ENTITY_TYPES = [
  'import_plan',
  'import_request',
  'purchase_order',
] as const;

// ---------------------------------------------------------------------------
// Import Plan schemas
// ---------------------------------------------------------------------------

export const ImportPlanItemInputSchema = z.object({
  productId: z.string().max(32, 'ID sản phẩm không hợp lệ'),
  supplierId: z.string().max(32, 'ID nhà cung cấp không hợp lệ'),
  quantity: z.number().int().positive('Số lượng phải lớn hơn 0'),
  expectedPrice: z.number().positive('Đơn giá phải lớn hơn 0'),
  notes: z.string().optional(),
});

export const CreateImportPlanSchema = z.object({
  warehouseId: z.string().max(32, 'ID kho không hợp lệ'),
  // FR-019: expectedDate must be today or future
  expectedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày dự kiến phải có định dạng YYYY-MM-DD')
    .refine(
      (d) => d >= new Date().toISOString().slice(0, 10),
      'Kỳ nhập hàng dự kiến phải là hôm nay hoặc trong tương lai'
    ),
  periodNote: z.string().optional(),
  items: z.array(ImportPlanItemInputSchema).min(1, 'Phải có ít nhất một sản phẩm'),
});

export const RejectPlanSchema = z.object({
  reason: z.string().min(5, 'Lý do từ chối phải có ít nhất 5 ký tự'),
});

// ApprovePlan and SubmitPlan have no body — empty schema for route validation
export const ApprovePlanSchema = z.object({});
export const SubmitPlanSchema = z.object({});

// ---------------------------------------------------------------------------
// Import Request schemas
// ---------------------------------------------------------------------------

export const ApproveRequestSchema = z.object({});

export const RejectRequestSchema = z.object({
  reason: z.string().min(5, 'Lý do từ chối phải có ít nhất 5 ký tự'),
});

// ---------------------------------------------------------------------------
// Purchase Order schemas
// ---------------------------------------------------------------------------

export const RecordResponseSchema = z.object({
  hasStock: z.boolean({ required_error: 'Phản hồi có hàng / không có hàng là bắt buộc' }),
  responseNote: z.string().optional(),
});

export const CancelOrderSchema = z.object({
  reason: z.string().min(5, 'Lý do hủy đơn hàng phải có ít nhất 5 ký tự'),
});

// ---------------------------------------------------------------------------
// Response types (inferred from schemas + manual for DB read shapes)
// ---------------------------------------------------------------------------

export type ImportPlanItemInput = z.infer<typeof ImportPlanItemInputSchema>;
export type CreateImportPlanRequest = z.infer<typeof CreateImportPlanSchema>;
export type RejectPlanRequest = z.infer<typeof RejectPlanSchema>;
export type RejectRequestRequest = z.infer<typeof RejectRequestSchema>;
export type RecordResponseRequest = z.infer<typeof RecordResponseSchema>;
export type CancelOrderRequest = z.infer<typeof CancelOrderSchema>;

export type ImportPlanStatus = (typeof IMPORT_PLAN_STATUSES)[number];
export type ImportRequestStatus = (typeof IMPORT_REQUEST_STATUSES)[number];
export type PurchaseOrderStatus = (typeof PURCHASE_ORDER_STATUSES)[number];
export type StatusHistoryEntityType = (typeof STATUS_HISTORY_ENTITY_TYPES)[number];

// Read-shape types (returned by API — subset of DB row, camelCase)
export type ImportPlanItem = {
  id: string;
  planId: string;
  productId: string;
  supplierId: string;
  quantity: number;
  expectedPrice: number;
};

export type ImportPlan = {
  id: string;
  planCode: string;
  warehouseId: string;
  createdBy: string;
  status: ImportPlanStatus;
  expectedDate: string;
  periodNote: string | null;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ImportRequest = {
  id: string;
  requestCode: string;
  planId: string;
  status: ImportRequestStatus;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PurchaseOrder = {
  id: string;
  orderCode: string;
  requestId: string;
  supplierId: string;
  status: PurchaseOrderStatus;
  sentAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  cancelActorId: string | null;
  createdAt: string;
  updatedAt: string;
};

export type PurchaseOrderItem = {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  expectedPrice: number;
};

export type SupplierResponse = {
  id: string;
  orderId: string;
  hasStock: boolean;
  responseNote: string | null;
  respondedAt: string;
  respondedBy: string;
};

export type StatusHistory = {
  id: string;
  entityType: StatusHistoryEntityType;
  entityId: string;
  action: string;
  fromStatus: string | null;
  toStatus: string;
  actorId: string;
  actorRole: string;
  reason: string | null;
  createdAt: string;
};
