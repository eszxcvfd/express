# express Development Guidelines

Auto-generated from all feature plans. Last updated: 2026-05-08

## Active Technologies
- TypeScript 5.x (API + Web) + Hono (API), React 18 + React Router, Drizzle ORM, Zod, i18next (Vietnamese UI), Vitest + Supertest (tests) (003-purchase-order)
- PostgreSQL via Neon HTTP driver (`neon-http`) — no `db.transaction()` support (003-purchase-order)

- TypeScript 5.x, Node.js LTS + Hono (API), drizzle-orm (DB), jose (JWT RS256), bcryptjs (password hash), @upstash/redis (session/blocklist), React + TanStack Query (Frontend) (002-auth-authorization)

## Project Structure

```text
src/
tests/
```

## Commands

npm test && npm run lint

## Code Style

TypeScript 5.x, Node.js LTS: Follow standard conventions

## Recent Changes
- 003-purchase-order: Added TypeScript 5.x (API + Web) + Hono (API), React 18 + React Router, Drizzle ORM, Zod, i18next (Vietnamese UI), Vitest + Supertest (tests)

- 002-auth-authorization: Added TypeScript 5.x, Node.js LTS + Hono (API), drizzle-orm (DB), jose (JWT RS256), bcryptjs (password hash), @upstash/redis (session/blocklist), React + TanStack Query (Frontend)

<!-- MANUAL ADDITIONS START -->
<!-- MANUAL ADDITIONS END -->
