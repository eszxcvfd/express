# Quickstart: Quy trình đặt hàng (Local Dev)

## Prerequisites

Same as existing project — no new tooling required.

## Run the API

```bash
cd apps/api
npm run dev
```

## Apply DB schema changes

```bash
cd apps/api
npm run db:migrate   # drizzle-kit push
npm run db:seed      # seeds statuses + new products/suppliers/warehouses
```

## Test the full happy path manually

```bash
# 1. Login as QUALITY_STAFF
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"quality01","password":"password"}'

# 2. Create import plan (use token from step 1)
curl -X POST http://localhost:3000/api/v1/import-plans \
  -H "Authorization: Bearer <token>" \
  -d '{"warehouseId":"wh-001","expectedDate":"2026-06-01T00:00:00Z","items":[{"productId":"prod-001","supplierId":"sup-001","quantity":100,"expectedPrice":18000}]}'

# 3. Submit plan
curl -X POST http://localhost:3000/api/v1/import-plans/<planId>/submit \
  -H "Authorization: Bearer <token>"

# 4. Login as ACCOUNTING_STAFF and approve
# ...follow same pattern for each step
```

## Run tests

```bash
cd apps/api
npm test
```

## Scheduler

The scheduler starts automatically with `npm run dev`. To manually trigger a send-check during development, call:

```bash
curl -X POST http://localhost:3000/api/v1/internal/scheduler/send-purchase-orders
```

(Protected by internal check — only callable from localhost or with internal token in production.)
