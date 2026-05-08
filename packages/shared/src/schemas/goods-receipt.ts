import { z } from 'zod';

export const StartReceivingInputSchema = z.object({
  purchaseOrderId: z.string().uuid(),
  warehouseId: z.string().max(32),
  receivedAt: z.string().datetime(),
  receiverName: z.string().min(1).max(256),
});

export const InspectionResultSchema = z.object({
  exterior: z.string().min(1),
  quantityDelivery: z.number().int().nonnegative(),
  quantityPo: z.number().int().nonnegative(),
  quality: z.string().min(1),
  mfgDate: z.string().datetime().optional(),
  expDate: z.string().datetime().optional(),
  packaging: z.string().min(1),
});

export const InspectInputSchema = z
  .object({
    result: z.enum(['PASS', 'DEFECT']),
    inspectionResult: InspectionResultSchema,
    defectDescription: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.result === 'DEFECT' && (!data.defectDescription || data.defectDescription.trim().length < 10)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['defectDescription'],
        message: 'Mô tả sai sót phải có ít nhất 10 ký tự khi kết quả là DEFECT',
      });
    }
  });

export const CreateGrItemSchema = z.object({
  productId: z.string().max(32),
  actualQuantity: z.number().int().positive(),
  plannedLocationId: z.string().max(32),
  mfgDate: z.string().datetime().optional(),
  expDate: z.string().datetime().optional(),
});

export const CreateGrPackageSchema = z.object({
  productId: z.string().max(32),
  quantity: z.number().int().positive(),
  locationId: z.string().max(32),
});

export const CreateGrInputSchema = z.object({
  items: z.array(CreateGrItemSchema).min(1),
  packages: z.array(CreateGrPackageSchema).min(1),
});

export const ItemUpdateSchema = z.object({
  itemId: z.string().uuid(),
  actualLocationId: z.string().max(32),
});

export const ConfirmWarehouseInInputSchema = z.object({
  itemUpdates: z.array(ItemUpdateSchema).min(1),
});

export const GoodsReceiptListItemSchema = z.object({
  id: z.string().uuid(),
  receiptCode: z.string(),
  purchaseOrderId: z.string().uuid(),
  warehouseId: z.string(),
  status: z.string(),
  receivedAt: z.string().nullable(),
  receiverName: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const GoodsReceiptDetailItemSchema = z.object({
  id: z.string().uuid(),
  productId: z.string(),
  productName: z.string().optional(),
  expectedQuantity: z.number().int(),
  actualQuantity: z.number().int(),
  plannedLocationId: z.string(),
  actualLocationId: z.string().nullable(),
  mfgDate: z.string().nullable(),
  expDate: z.string().nullable(),
});

export const GoodsReceiptDetailPackageSchema = z.object({
  id: z.string().uuid(),
  packageCode: z.string(),
  productId: z.string(),
  quantity: z.number().int().positive(),
  locationId: z.string(),
  labelPrinted: z.boolean(),
});

export const GoodsReceiptDetailSchema = z.object({
  id: z.string().uuid(),
  receiptCode: z.string(),
  purchaseOrderId: z.string().uuid(),
  warehouseId: z.string(),
  status: z.string(),
  receivedAt: z.string().nullable(),
  receiverName: z.string().nullable(),
  inspectionResult: InspectionResultSchema.nullable().optional(),
  defectDescription: z.string().nullable().optional(),
  signedById: z.string().uuid().nullable().optional(),
  signedAt: z.string().nullable().optional(),
  createdById: z.string().uuid().nullable().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  items: z.array(GoodsReceiptDetailItemSchema),
  packages: z.array(GoodsReceiptDetailPackageSchema),
});

export const ResolveDefectInputSchema = z.object({
  resolution: z.string().min(10),
  acceptGoods: z.boolean(),
});

export type StartReceivingInput = z.infer<typeof StartReceivingInputSchema>;
export type InspectionResult = z.infer<typeof InspectionResultSchema>;
export type InspectInput = z.infer<typeof InspectInputSchema>;
export type CreateGrItem = z.infer<typeof CreateGrItemSchema>;
export type CreateGrPackage = z.infer<typeof CreateGrPackageSchema>;
export type CreateGrInput = z.infer<typeof CreateGrInputSchema>;
export type ItemUpdate = z.infer<typeof ItemUpdateSchema>;
export type ConfirmWarehouseInInput = z.infer<typeof ConfirmWarehouseInInputSchema>;
export type ResolveDefectInput = z.infer<typeof ResolveDefectInputSchema>;
export type GoodsReceiptListItem = z.infer<typeof GoodsReceiptListItemSchema>;
export type GoodsReceiptDetail = z.infer<typeof GoodsReceiptDetailSchema>;
