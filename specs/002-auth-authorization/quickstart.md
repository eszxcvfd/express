# Quickstart: Auth & Authorization Dev Setup

## Prerequisites

- Node.js LTS + pnpm
- `.env` file in `apps/api/` with:
  ```
  DATABASE_URL=<neon-or-pglite-dummy>
  JWT_PRIVATE_KEY_PATH=./keys/private.pem
  JWT_PUBLIC_KEY_PATH=./keys/public.pem
  JWT_ISSUER=wms-api
  UPSTASH_REDIS_REST_URL=<upstash-or-dummy>
  UPSTASH_REDIS_REST_TOKEN=<token-or-dummy>
  ```

## Generate RS256 Keys (one-time)

```bash
cd apps/api
mkdir -p keys
openssl genrsa -out keys/private.pem 2048
openssl rsa -in keys/private.pem -pubout -out keys/public.pem
```

## Add bcryptjs

```bash
pnpm --filter @wms/api add bcryptjs
pnpm --filter @wms/api add -D @types/bcryptjs
```

## Run in dev (PGlite mode — no DB needed)

```bash
# Leave DATABASE_URL unset or set to 'dummy'
pnpm --filter @wms/api dev
```

PGlite bootstraps tables in-memory on first start. Users table is seeded with one default admin:
- username: `admin`
- password: `Admin@123`
- role: `system_administrator`

## Run tests

```bash
pnpm --filter @wms/api test
```

Tests use `NODE_ENV=test` → in-memory PGlite, mock Redis.

## Default Seed Account

To create a system administrator account, run:

```bash
pnpm --filter @wms/api run seed:admin
```

This will create an account using the credentials defined in your `.env` (or `.env.example` defaults):

| Field | Value |
|-------|-------|
| username | `admin` |
| password | `admin123` |
| role | `system_administrator` |
| employee_code | `ADMIN001` |
| status | `active` |

