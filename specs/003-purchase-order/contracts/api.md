# API Contracts: Quy trình đặt hàng

All responses follow the project envelope: `{ ok: true, data: … }` or `{ ok: false, error: { code, message } }`.  
All routes require `Authorization: Bearer <token>` unless noted.  
Base path: `/api/v1`

---

## Reference data (read-only)

### GET /products
Permission: any authenticated user  
Query: `?category=&search=&limit=50&offset=0`  
Response: `{ data: { products: Product[], total: number } }`

### GET /suppliers
Permission: any authenticated user  
Query: `?status=active&search=`  
Response: `{ data: { suppliers: Supplier[], total: number } }`

### GET /suppliers/:id/products
Permission: any authenticated user  
Returns only products linked via supplier_products for the given supplier.  
Response: `{ data: { products: SupplierProduct[] } }`

### GET /warehouses
Permission: any authenticated user  
Response: `{ data: { warehouses: Warehouse[], total: number } }`

---

## Import Plans

### POST /import-plans
Permission: `import_plans:create` (QUALITY_STAFF)  
Body:
```json
{
  "warehouseId": "wh-001",
  "expectedDate": "2026-06-01T00:00:00Z",
  "periodNote": "Kỳ tháng 6",
  "items": [
    { "productId": "prod-001", "supplierId": "sup-001", "quantity": 100, "expectedPrice": 18000, "notes": "" }
  ]
}
```
Validation: all items must have productId in supplier_products[supplierId].  
Response: `{ data: { plan: ImportPlan } }` (status: DRAFT)

### GET /import-plans
Permission: `import_plans:view`  
Query: `?status=&search=&limit=20&offset=0`  
QUALITY_STAFF sees only their own plans. ACCOUNTING_STAFF sees all.  
Response: `{ data: { plans: ImportPlan[], total: number } }`

### GET /import-plans/:id
Permission: `import_plans:view`  
Response: `{ data: { plan: ImportPlan, items: ImportPlanItem[] } }`

### POST /import-plans/:id/submit
Permission: `import_plans:create` (QUALITY_STAFF, owner only)  
Allowed when status = DRAFT.  
Response: `{ data: { plan: ImportPlan } }` (status: PENDING_ACCOUNTING)

### POST /import-plans/:id/approve
Permission: `import_plans:review` (ACCOUNTING_STAFF)  
Allowed when status = PENDING_ACCOUNTING.  
Side-effect: auto-creates import_request (PENDING_WAREHOUSE_DIRECTOR).  
Response: `{ data: { plan: ImportPlan, request: ImportRequest } }`

### POST /import-plans/:id/reject
Permission: `import_plans:review` (ACCOUNTING_STAFF)  
Allowed when status = PENDING_ACCOUNTING.  
Body: `{ "reason": "..." }` (required)  
Response: `{ data: { plan: ImportPlan } }` (status: ACCOUNTING_REJECTED)

---

## Import Requests

### GET /import-requests
Permission: `import_requests:view` (WAREHOUSE_DIRECTOR)  
Query: `?status=&limit=20&offset=0`  
Response: `{ data: { requests: ImportRequest[], total: number } }`

### GET /import-requests/:id
Permission: `import_requests:view`  
Response: `{ data: { request: ImportRequest, plan: ImportPlan, items: ImportPlanItem[] } }`

### POST /import-requests/:id/approve
Permission: `import_requests:review` (WAREHOUSE_DIRECTOR)  
Allowed when status = PENDING_WAREHOUSE_DIRECTOR.  
Response: `{ data: { request: ImportRequest } }` (status: WAREHOUSE_DIRECTOR_APPROVED)

### POST /import-requests/:id/reject
Permission: `import_requests:review` (WAREHOUSE_DIRECTOR)  
Allowed when status = PENDING_WAREHOUSE_DIRECTOR.  
Body: `{ "reason": "..." }` (required)  
Response: `{ data: { request: ImportRequest } }` (status: WAREHOUSE_DIRECTOR_REJECTED)

---

## Purchase Orders

### GET /purchase-orders
Permission: `purchase_orders:view` (ACCOUNTING_STAFF, WAREHOUSE_DIRECTOR, SUPPLIER_PORTAL)  
Query: `?status=&supplierId=&limit=20&offset=0`  
**Data isolation**: When role = `supplier_portal`, ignores `supplierId` query param and automatically filters to `supplierId = user.supplierId`. Returns 200 with 0 results if no matching orders (never 403 on list).  
Response: `{ data: { orders: PurchaseOrder[], total: number } }`

### GET /purchase-orders/:id
Permission: `purchase_orders:view`  
**Data isolation**: `supplier_portal` gets 403 Forbidden if `order.supplierId !== user.supplierId`.  
Response: `{ data: { order: PurchaseOrder, items: PurchaseOrderItem[], response?: SupplierResponse } }`

### POST /purchase-orders/:id/record-response
Permission: `purchase_orders:respond` (ACCOUNTING_STAFF **or** SUPPLIER_PORTAL)  
Allowed when status = SENT_TO_SUPPLIER.  
**Data isolation**: `supplier_portal` gets 403 Forbidden if `order.supplierId !== user.supplierId`.  
Body: `{ "hasStock": true|false, "responseNote": "..." }`  
Response: `{ data: { order: PurchaseOrder, response: SupplierResponse } }`

### POST /purchase-orders/:id/cancel
Permission: `purchase_orders:cancel` (ACCOUNTING_STAFF)  
Allowed when status = SUPPLIER_CONFIRMED_UNAVAILABLE.  
Body: `{ "reason": "..." }` (required)  
Response: `{ data: { order: PurchaseOrder } }` (status: CANCELLED)

---

## Status History

### GET /status-history?entityType=import_plan&entityId=:id
Permission: any authenticated user with view access to that entity  
Response: `{ data: { history: StatusHistory[] } }`

---

## Internal: Scheduler (not a public endpoint)

`POST /api/v1/internal/scheduler/send-purchase-orders`  
Called internally every 5 min by the in-process scheduler.  
Finds all purchase_orders where:
- status = `WAITING_PERIOD`
- linked import_request.status = `WAREHOUSE_DIRECTOR_APPROVED`
- linked import_plan.status = `ACCOUNTING_APPROVED`
- import_plan.expectedDate ≤ now

Updates each to `SENT_TO_SUPPLIER`, records sentAt and history.
