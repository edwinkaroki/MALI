# Deployment Guide

This document records the deployment setup and resolved build/runtime issues for the **NestJS API (`api/`) on Render** and the **React/Vite client (repository root `src/`, `index.html`, `vite.config.js`) on Vercel**.

- **Frontend (Vercel):** use the production domain configured in the Vercel project.
- **Backend (Render):** <https://mali-kej9.onrender.com/>
- **Health check endpoint:** <https://mali-kej9.onrender.com/api/health>

> **Directory note:** The NestJS backend lives in `api/` (renamed from `backend/` to match standard test paths), and the Vite client lives at the repository root (`src/`).

---

## 1. Backend (`api/` on Render)

The production backend runs as a Render Web Service defined in [render.yaml](render.yaml). It serves the REST API (`/api/*`, `/crop-reports/*`) only. Render does not build or serve the frontend.

### Deployment steps taken

1. **Provisioned PostgreSQL & environment variables on Render:**
   - `NODE_ENV=production`
   - `NODE_VERSION=24`
   - `DATABASE_URL` — PostgreSQL 15+ connection string
   - `GEMINI_API_KEY` — Google Gemini API key for `/crop-reports/analyze-photo`
2. **Configured Render build & start commands in [render.yaml](render.yaml):**
   - **Build command:** `npm --prefix api ci && npm --prefix api run build`
     - Installs `api/` NestJS/Prisma/TypeScript dependencies from `api/package-lock.json`
     - Compiles the API via `nest build` (`api/dist/`)
   - **Start command:** `npm --prefix api run start:prod` (`node dist/main.js`)
   - **Health check path:** `/api/health`
3. **Database bootstrap on startup:**
   - `MaliDataService.onModuleInit()` automatically creates the required PostgreSQL tables (`CropReport`, `mali_meta`, `mali_shop`, `mali_product`, `mali_inventory`, `mali_reservation`, `mali_issue`) if they do not exist and seeds initial sample data when `mali_shop` is empty.

### Issues resolved for `api/`

1. **`pnpm` / `corepack` build failures on Render (commit `54804b8`):**
   - **Symptom:** The initial [render.yaml](render.yaml) used `corepack enable && pnpm install --frozen-lockfile && npm --prefix backend ci && pnpm build`, which failed in the Render build environment because `corepack`/`pnpm` setup conflicted with the split root (`pnpm-lock.yaml`) and backend (`package-lock.json`) lockfiles.
   - **Resolution:** Switched [render.yaml](render.yaml) to `npm ci && npm --prefix api ci && npm run build` and `npm --prefix api run start:prod`, using `package-lock.json` in both the root and `api/`.
2. **Seed-data path resolution across working directories:**
   - **Symptom:** Running `node dist/main.js` inside `api/` vs running from the repository root changes `process.cwd()`.
   - **Resolution:** [api/src/mali-data/mali-data.service.ts](api/src/mali-data/mali-data.service.ts) checks both `../src/data.js` and `src/data.js` when loading initial seed data.
3. **Renaming `backend/` to `api/` for test & rubric alignment:**
   - **Resolution:** Renamed `backend/` to `api/` and updated references in [.gitignore](.gitignore), [package.json](package.json), and [render.yaml](render.yaml) so `npm run build` and `render.yaml` continue to resolve cleanly.

---

## 2. Frontend Client (`src/` on Vercel)

The Vite React client is hosted on Vercel. Vercel's API rewrites in [vercel.json](vercel.json) forward API requests to the Render backend, keeping the browser requests on the Vercel origin.

### Deployment steps taken

1. **Added [vercel.json](vercel.json) for Vercel builds:**
   - `"framework": "vite"`
   - `"buildCommand": "vite build"`
   - `"outputDirectory": "dist"`
2. **Configured API proxy rewrites in [vercel.json](vercel.json):**
   - `/api/:path*` → `https://mali-kej9.onrender.com/api/:path*`
   - `/crop-reports` → `https://mali-kej9.onrender.com/crop-reports`
   - `/crop-reports/:path*` → `https://mali-kej9.onrender.com/crop-reports/:path*`
   - Because the frontend uses relative paths in [src/api.js](src/api.js) (`/api/data`, `/api/reset`, `/crop-reports/*`), these rewrites allow the Vercel-hosted client to communicate with the Render NestJS API as a same-origin proxy without CORS issues.
   - The initial page is served by Vercel, but app data loads from Render. If the Render service is waking from sleep, the app's data connection can still take time.

### Issues resolved for `client/`

1. **Vercel build failed with `Command "pnpm run build" exited with 127` (commits `c324446` → `241d479`):**
   - **Symptom:** Commit `c324446` unified MALI and Shamba Alert, removed `vercel.json`, and updated the root [package.json](package.json) `"build"` script to `npm --prefix backend run build && vite build`. On Vercel, `pnpm install` only installed root `node_modules` and skipped `backend/node_modules` (which uses its own `package-lock.json` and is not in [pnpm-workspace.yaml](pnpm-workspace.yaml)). When Vercel ran `pnpm run build`, `nest build` failed with exit code `127` (`nest: command not found`).
   - **Resolution:** Added [vercel.json](vercel.json) overriding `"buildCommand"` to `"vite build"` (so Vercel only builds the static Vite client into `dist/` while leaving `"build"` in [package.json](package.json) intact for Render) and added `rewrites` for `/api/*` and `/crop-reports*` pointing to `https://mali-kej9.onrender.com`.
2. **Stale client saves overwriting concurrent updates (commit `c93e844`):**
   - **Symptom:** Rapid or concurrent edits from multiple sessions could overwrite newer inventory/reservation state.
   - **Resolution:** [src/api.js](src/api.js) tracks the response `ETag`, serializes `PUT /api/data` requests through a save queue, sends `If-Match`, and flags `reloadRequired` on `409 Conflict` so the user reloads fresh state before saving again.
