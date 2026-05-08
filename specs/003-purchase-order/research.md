# Research: Quy trình đặt hàng (Purchase Order Workflow)

**Branch**: `003-purchase-order` | **Date**: 2026-05-08

## 1. Scheduler strategy for auto-send to supplier

**Decision**: Use a Node.js `setInterval`-based in-process scheduler running every 5 minutes (not a cron library).

**Rationale**: The project already uses `@upstash/qstash` for async events. However, the "check if period has arrived" job needs to be a periodic pull, not an event push. Since the stack is a single Node.js process (Hono + `@hono/node-server`), a `setInterval` started in `server.ts` at startup is the simplest solution that doesn't add new dependencies. QStash is already present and could be used for the webhook delivery once an order is "ready", but the scheduler trigger itself remains in-process.

**Alternatives considered**:
- External cron (e.g., pg_cron, Upstash QStash scheduled messages): adds infrastructure dependency not currently in the stack.
- `node-cron` package: extra dependency for trivial interval; `setInterval` suffices.

---

## 2. Auto-create `import_request` on accounting approval

**Decision**: Inline service call inside the accounting-approval route handler — no separate event/queue.

**Rationale**: The import_request is a direct 1:1 synchronous consequence of accounting approval. The existing pattern (service methods called directly from route handlers, audit logged immediately) matches this perfectly. No eventual-consistency guarantees are needed here.

**Alternatives considered**:
- QStash webhook: over-engineered for a synchronous requirement.
- DB trigger: logic belongs in application layer per constitution (readable, maintainable code).

---

## 3. Polymorphic `status_history` vs. per-table history

**Decision**: Use a single `status_history` table with `entity_type` + `entity_id` columns (polymorphic).

**Rationale**: The spec defines history across three entity types (import_plan, import_request, purchase_order). A single table reduces duplication and provides a unified audit trail. The existing `audit_entries` table uses a similar pattern (`record_table` + `record_id`). No joins across entity types are needed — queries are always filtered by entity_type + entity_id.

**Alternatives considered**:
- Per-table history tables: 3× duplication of identical schema.
- Reuse `audit_entries`: audit_entries is for cross-cutting security audit; status_history is domain-specific workflow state. Keeping them separate preserves single-responsibility.

---

## 4. Enum representation in PostgreSQL + Drizzle

**Decision**: Use `varchar` columns with a TypeScript string union type, matching the existing schema pattern (`status` fields throughout schema.ts use `varchar`). Do NOT use PostgreSQL native `CREATE TYPE ENUM`.

**Rationale**: The existing schema uses `varchar` for all enum-like fields (e.g., `users.role`, `users.status`, `qstash_events.status`). Native PG enums require a migration to add values; varchar is more flexible. Drizzle's type inference with `$type<>()` provides TypeScript safety.

---

## 5. Supplier-product validation

**Decision**: Validate `product_id` ∈ supplier's products at the service layer (not DB constraint), querying `supplier_products` before insert.

**Rationale**: The business rule is "a product in an import_plan_item must be supplied by the chosen supplier". This is a business constraint, not a pure referential integrity constraint. Service-layer validation produces clear Vietnamese error messages per constitution III. A DB CHECK constraint cannot easily express this cross-table rule.

---

## 6. Frontend page structure

**Decision**: Add three new pages under `apps/web/src/pages/`:
- `ImportPlanListPage.tsx` — QUALITY_STAFF creates plans, ACCOUNTING_STAFF reviews them
- `ImportRequestPage.tsx` — WAREHOUSE_DIRECTOR reviews requests
- `PurchaseOrderPage.tsx` — ACCOUNTING_STAFF records supplier response + cancellation

**Rationale**: Follows the existing pattern (one page per major list view). Shared components (`PageHeader`, status badges) reused per constitution III.

---

## 7. RBAC permissions to add

New permissions needed in `rbac.ts`:

```
quality_management_staff: import_plans:create, import_plans:view
accounting_staff: import_plans:review, purchase_orders:respond, purchase_orders:cancel, import_plans:view
warehouse_director: import_requests:review, import_requests:view
```

These extend the existing `ROLE_PERMISSIONS` map — no structural changes to RBAC middleware required.
