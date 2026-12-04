# Contributions

This capstone project was designed, implemented, tested, and deployed individually by **Edwin Karoki** (`edwinkaroki`).

## Edwin Karoki — Sole Developer

- **Frontend (React + Vite client at repository root `src/`)**:
  - Built the mobile-first responsive UI shell ([src/components/AppShell.jsx](src/components/AppShell.jsx)), shared components ([src/components/shared.jsx](src/components/shared.jsx)), and styling ([src/styles.css](src/styles.css)) with a role switcher for **Farmer**, **Agrovet**, and **Admin** views.
  - Implemented Farmer workflows in [src/screens/FarmerScreens.jsx](src/screens/FarmerScreens.jsx): searching and filtering agrovet listings by county, category, and availability; inspecting shop details, directions, and stock freshness; creating time-limited pickup reservations; tracking reservation codes; and reporting listing issues.
  - Implemented Agrovet workflows in [src/screens/AgrovetScreens.jsx](src/screens/AgrovetScreens.jsx): shop overview KPIs, adding/editing inventory quantities and prices, confirming/completing/cancelling farmer pickup reservations, and updating shop profile details.
  - Implemented Admin workflows in [src/screens/AdminScreens.jsx](src/screens/AdminScreens.jsx): network overview metrics, toggling shop verification badges, adding catalog products, and filtering/resolving reported listing issues.
  - Built the **Shamba Alert** crop reporting experience in [src/screens/CropReportScreen.jsx](src/screens/CropReportScreen.jsx) and integrated ward-level recent crop warning alerts into the Farmer home view.
  - Implemented the frontend API client ([src/api.js](src/api.js)) with `ETag` / `If-Match` optimistic concurrency handling, serialized save queueing, and multipart photo upload for AI crop symptom drafting.
- **Backend (`api/` — NestJS + PostgreSQL + Prisma ORM)**:
  - Unified the earlier JSON file prototype (`server/index.js`) and Shamba Alert into a single NestJS 12 API in [api/src/](api/src/).
  - Implemented [api/src/mali-data/mali-data.service.ts](api/src/mali-data/mali-data.service.ts) and [api/src/mali-data/mali-data.controller.ts](api/src/mali-data/mali-data.controller.ts) for PostgreSQL schema bootstrapping, legacy/seed data migration, `REPEATABLE READ` reads, transactional `PUT /api/data` updates with `ETag` / `If-Match` conflict detection (`409 Conflict`), and `POST /api/reset`.
  - Implemented strict cross-entity domain validation in [api/src/mali-data/validate-demo-data.ts](api/src/mali-data/validate-demo-data.ts) to reject dangling references, invalid statuses, and oversold active reservations.
  - Implemented [api/src/crop-reports/crop-reports.service.ts](api/src/crop-reports/crop-reports.service.ts) and [api/src/crop-reports/crop-reports.controller.ts](api/src/crop-reports/crop-reports.controller.ts) with preliminary symptom-matching rules, 7-day ward/crop alert clustering (`count >= 3`), and Gemini (`@google/genai`) photo analysis with file type and 5 MB size validation.
- **Testing & Deployment**:
  - Configured Vitest unit and end-to-end test suites in [api/src/](api/src/) and [api/test/](api/test/).
  - Configured unified Node/PostgreSQL deployment on Render ([render.yaml](render.yaml)) and frontend proxy deployment on Vercel ([vercel.json](vercel.json)), and resolved build/dependency issues across both platforms.
