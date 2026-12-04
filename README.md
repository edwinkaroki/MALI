# MALI Agritech & Shamba Alert

MALI is a mobile-first Kenyan agritech web application that connects farmers with local agrovets to check input availability, reserve pickup orders, report listing issues, and share ward-level crop health warnings (**Shamba Alert**) with optional AI photo drafting.

## Live Deployed URLs

- **Live Web App & API (Render):** <https://mali-kej9.onrender.com/>
- **API Health Check:** <https://mali-kej9.onrender.com/api/health>
- **Vercel Client Proxy Config:** [vercel.json](vercel.json) (builds the Vite client and proxies `/api/*` and `/crop-reports*` to `https://mali-kej9.onrender.com`)

> Note: Render free-tier instances sleep after inactivity, so the first request after idle may take ~30–50 seconds to wake up.

## Features

### Farmer View
- **Find Agrovet Inputs:** Search products and filter listings by county, category, and stock availability, with stock-freshness indicators and shop contact/directions.
- **Pickup Reservations:** Request time-limited pickup reservations with generated reservation codes (`ML-*`) and track reservation statuses (`Requested`, `Confirmed`, `Collected`, `Cancelled`, `Unavailable`, `Expired`).
- **Listing Issue Reporting:** Flag stock mismatches, price mismatches, or outdated shop details for follow-up.
- **Community Crop Warnings:** View 7-day ward-level crop health alerts surfaced automatically when 3 or more matching reports are filed in the same ward.

### Shamba Alert (Crop Reporting)
- **Submit Crop Reports:** Log crop type, observed symptoms, location, and ward, with automatic preliminary cause rules (e.g., potato blight, fall armyworm on maize, coffee berry disease).
- **AI Photo Drafting:** Upload a JPEG, PNG, or WebP plant photo (up to 5 MB) to pre-fill crop, visible symptoms, and possible cause using Google Gemini (`POST /crop-reports/analyze-photo`).
- **Ward Report Feed:** Search recent farmer-submitted crop reports filtered by ward.

### Agrovet Owner View
- **Shop Overview:** Track active pickup requests, low-stock items (`<= 7` packs), and listing freshness over the last 48 hours.
- **Inventory Management:** Add new product listings or update stock quantities and prices.
- **Reservation Fulfillment & Profile:** Confirm, mark collected, mark unavailable, or cancel farmer reservations, and update shop hours, phone, and directions.

### Admin View
- **Network Overview:** Monitor total shops, listings, active reservations, and open issues.
- **Shop & Catalog Controls:** Toggle shop verification labels and add new products to the shared catalog.
- **Issue Resolution:** Filter and mark farmer-reported issues as resolved.

### Backend Integrity & Concurrency
- **Optimistic Concurrency Control:** `GET /api/data` returns a SHA-256 `ETag`; `PUT /api/data` requires a matching `If-Match` header inside a PostgreSQL `FOR UPDATE` transaction (`409 Conflict` on stale saves).
- **Cross-Entity Domain Validation:** Rejects dangling foreign keys, invalid statuses, negative quantities/prices, and active reservations that oversell available inventory.
- **Demo Reset:** Restore the sample dataset at any time via `POST /api/reset`.

## Tech Stack

- **Frontend (`src/`):** React 19, Vite 8, Lucide React, responsive CSS
- **Backend (`api/`):** NestJS 12, TypeScript 6, Express (`@nestjs/platform-express`), Multer, `@google/genai`
- **Database:** PostgreSQL 15+, `pg`, Prisma ORM (`@prisma/orm-postgres`)
- **Testing:** Vitest 4, `@nestjs/testing`, Supertest
- **Deployment:** Render ([render.yaml](render.yaml)) and Vercel ([vercel.json](vercel.json))

## Local Setup

### Prerequisites
- Node.js 22+ (tested on Node 24)
- `pnpm` (or `npm`)
- PostgreSQL 15+

### 1. Install dependencies

```bash
pnpm install
npm --prefix api ci
```

*(You can also use `npm ci` instead of `pnpm install` at the repository root.)*

### 2. Configure environment variables

Copy `api/.env.example` to `api/.env` and update the values:

```bash
cp api/.env.example api/.env
```

```env
DATABASE_URL="postgresql://user:password@host/dbname?sslmode=require"
GEMINI_API_KEY="your-gemini-api-key"
CORS_ORIGIN=""
PORT=3000
```

- `DATABASE_URL` is required for starting the API server.
- `GEMINI_API_KEY` is required for `/crop-reports/analyze-photo`.

### 3. Run locally in development

Start the NestJS API (runs on `http://localhost:3000` and auto-creates/seeds PostgreSQL tables on first start):

```bash
pnpm backend
```

Start the Vite frontend in a second terminal (runs on `http://localhost:3100` and proxies `/api` and `/crop-reports` to `http://localhost:3000`):

```bash
pnpm dev
```

### 4. Run tests

```bash
# Unit tests (api/src/**/*.spec.ts)
npm --prefix api test

# End-to-end API tests (api/test/*.e2e-spec.ts)
npm --prefix api run test:e2e
```

### 5. Production build

```bash
npm run build
```

This compiles the NestJS API into `api/dist/` and bundles the Vite client into `dist/`. In production (`npm --prefix api run start:prod`), NestJS serves the compiled frontend alongside the API. See [DEPLOYMENT.md](DEPLOYMENT.md) for Render and Vercel details, and [CONTRIBUTIONS.md](CONTRIBUTIONS.md) for authorship.

## Screenshots

> **Pending capture:** Add screenshots of the live app (`docs/screenshots/`) covering:
> - Farmer — Find Inputs & Community Crop Warnings
> - Shamba Alert — Report Crop Issue & Photo Draft
> - Agrovet Owner — Overview & Inventory Management
> - Admin — Network Overview & Shop Verification

## Prototype Limitations

- Farmer, Agrovet, and Admin are demo perspectives selected with the role switcher; there is no authentication or access control.
- Sample shops, phone numbers, listings, prices, reservations, and reports are fictional demo data.
- Crop warnings reflect community reports and AI drafts are preliminary suggestions—not confirmed agronomic diagnoses or pesticide recommendations.
