# API Contract: Goods Receipts (Phiếu Nhập Kho)

**Base path**: `/api/v1/goods-receipts`  
**Authentication**: Bearer JWT required on all routes  
**Response envelope**: `{ ok: true, data: ... }` or `{ ok: false, error: { status, message } }`

---

## Endpoints

### GET `/api/v1/goods-receipts`

List goods receipts with optional filtering.

**Permission**: `goods-receipts:view` (all authenticated roles)

**Query params**:
- `status` — filter by GR status string
- `warehouseId` — filter by warehouse
- `purchaseOrderId` — filter by originating PO
- `limit` — default 20, max 100
- `offset` — default 0

**Response 200**:
```json
{
  "ok": true,
  "data": {
    "total": 42,
    "receipts": [
      {
        "id": "uuid",
        "receiptCode": "GR-202605-0001",
        "purchaseOrderId": "uuid",
        "warehouseId": "wh-001",
        "status": "PENDING_WAREHOUSE_IN",
        "receivedAt": "2026-05-08T10:00:00Z",
        "receiverName": "Nguyễn Văn A",
        "createdAt": "2026-05-08T10:05:00Z",
        "updatedAt": "2026-05-08T10:05:00Z"
      }
    ]
  }
}
```

---

### GET `/api/v1/goods-receipts/:id`

Get full detail of one GR including items and packages.

**Permission**: `goods-receipts:view`

**Response 200**:
```json
{
  "ok": true,
  "data": {
    "id": "uuid",
    "receiptCode": "GR-202605-0001",
    "purchaseOrderId": "uuid",
    "warehouseId": "wh-001",
    "status": "GR_CREATED",
    "receivedAt": "2026-05-08T10:00:00Z",
    "receiverName": "Nguyễn Văn A",
    "inspectionResult": {
      "exterior": "Tốt",
      "quantityDelivery": 100,
      "quantityPo": 100,
      "quality": "Đạt",
      "mfgDate": "2026-01-01",
      "expDate": "2027-01-01",
      "packaging": "Nguyên vẹn"
    },
    "defectDescription": null,
    "signedById": "uuid",
    "signedAt": "2026-05-08T11:00:00Z",
    "createdById": "uuid",
    "createdAt": "2026-05-08T10:05:00Z",
    "updatedAt": "2026-05-08T11:00:00Z",
    "items": [
      {
        "id": "uuid",
        "productId": "prod-001",
        "productName": "Gạo Thơm ST25",
        "expectedQuantity": 100,
        "actualQuantity": 100,
        "plannedLocationId": "loc-ktt-a1-1",
        "actualLocationId": null,
        "mfgDate": null,
        "expDate": null
      }
    ],
    "packages": [
      {
        "id": "uuid",
        "packageCode": "PKG-GR-202605-0001-001",
        "productId": "prod-001",
        "quantity": 50,
        "locationId": "loc-ktt-a1-1",
        "labelPrinted": false
      }
    ]
  }
}
```

---

### POST `/api/v1/goods-receipts/start-receiving`

QC records goods arrival. Creates GR in `UNDER_INSPECTION` status.

**Permission**: `goods-receipts:create`  
**Role**: `quality_management_staff`

**Request body**:
```json
{
  "purchaseOrderId": "uuid",
  "warehouseId": "wh-001",
  "receivedAt": "2026-05-08T09:00:00Z",
  "receiverName": "Nguyễn Văn A"
}
```

**Response 201**: `{ ok: true, data: { id, receiptCode, status: "UNDER_INSPECTION" } }`

**Errors**:
- 409: GR already exists for this PO (`DUPLICATE_GR`)
- 400: PO not in eligible status (`PO_NOT_AWAITING_RECEIVING`)
- 404: PO not found

---

### POST `/api/v1/goods-receipts/:id/inspect`

QC records inspection results and marks pass or defect.

**Permission**: `goods-receipts:inspect`  
**Role**: `quality_management_staff`

**Request body (pass)**:
```json
{
  "result": "PASS",
  "inspectionResult": {
    "exterior": "Tốt",
    "quantityDelivery": 100,
    "quantityPo": 100,
    "quality": "Đạt",
    "mfgDate": "2026-01-01",
    "expDate": "2027-01-01",
    "packaging": "Nguyên vẹn"
  }
}
```

**Request body (fail)**:
```json
{
  "result": "DEFECT",
  "inspectionResult": { "..." : "..." },
  "defectDescription": "Hàng bị ẩm mốc, 20 kiện bị hỏng vỏ bao bì"
}
```

**Response 200**: `{ ok: true, data: { id, status } }`

---

### POST `/api/v1/goods-receipts/:id/handle-defect`

Warehouse Director acknowledges defect and starts supplier negotiation.

**Permission**: `goods-receipts:handle-defects`  
**Role**: `warehouse_director`

**Request body**: `{}` (no body required — action is the trigger)

**Response 200**: `{ ok: true, data: { id, status: "PROCESSING_WITH_SUPPLIER" } }`

---

### POST `/api/v1/goods-receipts/:id/sign`

QC signs off receipt.

**Permission**: `goods-receipts:sign`  
**Role**: `quality_management_staff`

**Request body**: `{}` (actor derived from JWT)

**Response 200**: `{ ok: true, data: { id, status: "SIGNED", signedAt, signedById } }`

---

### POST `/api/v1/goods-receipts/:id/create-gr`

QC creates the formal GR document with items and planned locations.

**Permission**: `goods-receipts:create`  
**Role**: `quality_management_staff`

**Request body**:
```json
{
  "items": [
    {
      "productId": "prod-001",
      "actualQuantity": 100,
      "plannedLocationId": "loc-ktt-a1-1",
      "mfgDate": "2026-01-01",
      "expDate": "2027-01-01"
    }
  ],
  "packages": [
    {
      "productId": "prod-001",
      "quantity": 50,
      "locationId": "loc-ktt-a1-1"
    }
  ]
}
```

**Response 200**: `{ ok: true, data: { id, status: "GR_CREATED", warnings?: ["QUANTITY_EXCEEDS_PO"] } }`

**Query param**: `?force=true` — bypass quantity overrun warning

---

### POST `/api/v1/goods-receipts/:id/confirm-labels`

QC confirms labels/decals have been printed and attached.

**Permission**: `goods-receipts:label`  
**Role**: `quality_management_staff`

**Request body**: `{}`

**Response 200**: `{ ok: true, data: { id, status: "LABELS_PRINTED" } }`

---

### POST `/api/v1/goods-receipts/:id/complete-inspection`

QC hands off to warehouse operations.

**Permission**: `goods-receipts:complete-inspection`  
**Role**: `quality_management_staff`

**Request body**: `{}`

**Response 200**: `{ ok: true, data: { id, status: "PENDING_WAREHOUSE_IN" } }`

---

### POST `/api/v1/goods-receipts/:id/start-warehousing`

Warehouse operator begins moving goods to storage.

**Permission**: `goods-receipts:warehouse-in`  
**Role**: `warehouse_operator`

**Request body**: `{}`

**Response 200**: `{ ok: true, data: { id, status: "WAREHOUSING" } }`

---

### POST `/api/v1/goods-receipts/:id/confirm-warehouse-in`

Warehouse operator confirms all goods placed. Triggers inventory update.

**Permission**: `goods-receipts:warehouse-in`  
**Role**: `warehouse_operator`

**Request body**:
```json
{
  "itemUpdates": [
    {
      "itemId": "uuid",
      "actualLocationId": "loc-ktt-a1-2"
    }
  ]
}
```

**Response 200**:
```json
{
  "ok": true,
  "data": {
    "id": "uuid",
    "status": "COMPLETED",
    "inventoryUpdated": true,
    "movementsCreated": 3
  }
}
```

---

### GET `/api/v1/goods-receipts/:id/labels`

Returns label/decal data for printing.

**Permission**: `goods-receipts:view`

**Response 200**:
```json
{
  "ok": true,
  "data": {
    "receiptCode": "GR-202605-0001",
    "packages": [
      {
        "packageCode": "PKG-GR-202605-0001-001",
        "productId": "prod-001",
        "productName": "Gạo Thơm ST25",
        "quantity": 50,
        "unit": "kg",
        "locationCode": "A1-1",
        "receiptCode": "GR-202605-0001"
      }
    ]
  }
}
```

---

## Storage Locations Reference

### GET `/api/v1/storage-locations`

List available storage locations.

**Query params**: `warehouseId` (required)

**Response 200**:
```json
{
  "ok": true,
  "data": [
    { "id": "loc-ktt-a1-1", "code": "A1-1", "description": "Dãy A, Kệ 1, Tầng 1", "warehouseId": "wh-001" }
  ]
}
```

---

## Inventory Reference

### GET `/api/v1/inventory`

Warehouse-level inventory view.

**Query params**: `warehouseId`, `productId` (both optional filters)

**Response 200**:
```json
{
  "ok": true,
  "data": [
    { "warehouseId": "wh-001", "productId": "prod-001", "productName": "Gạo Thơm ST25", "quantity": 150 }
  ]
}
```

### GET `/api/v1/inventory/movements`

Inventory movement history.

**Query params**: `warehouseId`, `productId`, `receiptId`, `limit`, `offset`

**Response 200**:
```json
{
  "ok": true,
  "data": {
    "total": 10,
    "movements": [
      {
        "id": "uuid",
        "movementType": "GOODS_RECEIPT",
        "quantityDelta": 100,
        "quantityBefore": 50,
        "quantityAfter": 150,
        "referenceId": "uuid",
        "referenceType": "goods_receipt",
        "createdAt": "2026-05-08T12:00:00Z"
      }
    ]
  }
}
```
