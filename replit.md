# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)

## Application

**URL Intelligence Analyzer** — a full-stack web app where users submit any URL and get a rich analysis report. Firecrawl.dev is the core scraping engine for every analysis.

### Features
- URL submission form → Firecrawl scrapes the page (always triggered)
- SEO metrics: word count, heading counts, image count, links, canonical, OG, Twitter Card
- Readability score (Flesch reading ease)
- Keyword extraction from scraped markdown
- Auto-generated plain-English summary
- Analysis history with full pagination
- Delete analyses with confirmation
- Collapsible raw markdown view

### Secrets Required
- `FIRECRAWL_API_KEY` — from firecrawl.dev

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server
│   └── url-analyzer/       # React + Vite frontend
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
│       └── src/schema/
│           └── analyses.ts # URL analyses table
├── scripts/                # Utility scripts
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck` (which runs `tsc --build --emitDeclarationOnly`). This builds the full dependency graph so that cross-package imports resolve correctly. Running `tsc` inside a single package will fail if its dependencies haven't been built yet.
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck; actual JS bundling is handled by esbuild/tsx/vite...etc, not `tsc`.
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array. `tsc --build` uses this to determine build order and skip up-to-date packages.

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes live in `src/routes/` and use `@workspace/api-zod` for request and response validation and `@workspace/db` for persistence.

- Entry: `src/index.ts` — reads `PORT`, starts Express
- App setup: `src/app.ts` — mounts CORS, JSON/urlencoded parsing, routes at `/api`
- Routes:
  - `src/routes/health.ts` — `GET /api/healthz`
  - `src/routes/analyses.ts` — CRUD for URL analyses; calls Firecrawl on every POST
- Lib:
  - `src/lib/firecrawl.ts` — Firecrawl SDK wrapper
  - `src/lib/analyzer.ts` — SEO metrics extraction, keyword extraction, readability score, summary generation
- Depends on: `@workspace/db`, `@workspace/api-zod`, `@mendable/firecrawl-js`

### `artifacts/url-analyzer` (`@workspace/url-analyzer`)

React + Vite frontend.

- Home page: URL input bar + recent analyses history list
- Analysis detail page: full SEO metrics, keywords, summary, raw markdown viewer

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL.

- `src/schema/analyses.ts` — `analyses` table

Production migrations are handled by Replit when publishing. In development, use `pnpm --filter @workspace/db run push`.

### `lib/api-spec` (`@workspace/api-spec`)

Owns the OpenAPI 3.1 spec (`openapi.yaml`) and the Orval config (`orval.config.ts`).

Run codegen: `pnpm --filter @workspace/api-spec run codegen`
