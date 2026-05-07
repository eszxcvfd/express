# Event Contracts: QStash Domain Events

**Feature**: 001-wms-foundation  
**Phase**: 1 — Design  

---

## Event Envelope

All events published to QStash follow this envelope:

```typescript
interface DomainEvent<T> {
  eventId: string;       // UUID, for idempotency
  eventType: string;     // e.g., "record.created"
  version: '1.0';        // schema version
  timestamp: string;     // ISO 8601
  payload: T;
}
```

---

## Event Catalog

| Event Type | Published By | Consumed By | Endpoint |
|---|---|---|---|
| `record.created` | API handlers (POST) | Audit consumer | `POST /api/v1/webhooks/qstash/audit` |
| `record.updated` | API handlers (PATCH/PUT) | Audit consumer | `POST /api/v1/webhooks/qstash/audit` |
| `notification.dispatch` | Any handler | Notification consumer | `POST /api/v1/webhooks/qstash/notification` |

---

## QStash Configuration

- **Topic**: `wms-events` (single topic for foundation phase)
- **Retry policy**: 3 retries, exponential backoff (2s, 4s, 8s)
- **Dead-letter**: events that exhaust retries are logged to `QStashEvent` table with `status: "failed"`
- **Signature verification**: All consumers verify `Upstash-Signature` using `@upstash/qstash` receiver

---

## Idempotency Strategy

- Each event has a unique `eventId` (UUID)
- Consumers check `QStashEvent.qstash_message_id` before processing
- If `qstash_message_id` already exists in `processed` state → return 200 immediately (no re-process)
- This prevents duplicate audit entries from QStash retries

---

## Frontend Event Contract (SSE / Polling)

The frontend polls `GET /api/v1/notifications` every 30 seconds (foundation phase).  
Future phases may upgrade to Server-Sent Events (SSE) via `GET /api/v1/notifications/stream`.  
The SSE endpoint structure is reserved:

```
GET /api/v1/notifications/stream
Content-Type: text/event-stream

data: { "type": "notification", "payload": NotificationSchema }
```
