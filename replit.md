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

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.

## Artifacts

### NovelAI 图片生成器 (`artifacts/novelai-gen`)

- **Type**: react-vite
- **Preview path**: `/`
- **Purpose**: Standalone beginner-friendly NovelAI image generation tool
- **Key features**:
  - API key stored in localStorage (user supplies their own key)
  - Positive/negative prompt inputs (Chinese UI)
  - Model, size, sampler, noise schedule selectors
  - Steps, CFG scale, seed sliders/inputs
  - Quality toggle, SMEA, SMEA Dyn checkboxes
  - Generate button with loading animation
  - Image display with download support
  - Local history (last 10 images, persisted to localStorage)
- **Frontend**: React + Vite + Tailwind, dark atmospheric theme

### API Server (`artifacts/api-server`)

- **Type**: Express 5 API server
- **Routes**:
  - `GET /api/healthz` — health check
  - `POST /api/novelai/generate` — NovelAI proxy (receives API key + params, returns base64 image)
- **Key packages**: `adm-zip` (for extracting images from NovelAI ZIP responses)
- **NovelAI proxy**: Forwards to `https://api.novelai.net/ai/generate-image`, unzips response, returns base64 PNG + seed

## Architecture Notes

- **API key security**: The NovelAI API key is entered by the user in the frontend and sent per-request to the backend proxy. It is NOT stored server-side.
- **OpenAPI codegen fix**: `lib/api-spec/fix-zod-index.mjs` patches the generated `lib/api-zod/src/index.ts` to use `export type *` for the types folder, avoiding naming conflicts between Zod schemas and TypeScript interfaces.
