# MALI agritech demo

MALI is a mobile-first Kenyan agritech prototype for checking sample agrovet listings, requesting pickup reservations, managing a shop's inventory, and reviewing demo network activity.

## Run locally

Requirements: Node.js 22+, pnpm, and PostgreSQL 15+.

Install the frontend and backend dependencies:

```bash
pnpm install
npm --prefix backend ci
```

Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL`. Set `GEMINI_API_KEY` to enable photo suggestions.

Start the single NestJS API from the project folder:

```bash
pnpm backend
```

Start the MALI frontend in a second terminal:

```bash
pnpm dev
```

The MALI site runs on `http://localhost:3100`; the API runs on `http://localhost:3000`. Vite forwards both MALI data and crop-report requests to that API.

On first start, the API creates the MALI tables in the configured PostgreSQL database and imports `server/data.json` if an earlier local demo file exists. If there is no earlier file and the tables are empty, it loads the sample listings. Crop reports and MALI data now use the same API and database.

To create a production build:

```bash
pnpm build
```

The production build contains both the NestJS API and the MALI site. NestJS serves the built site and handles both MALI and crop-report APIs from the same service. The included `render.yaml` describes this single-service deployment.

The frontend and backend run as separate development processes locally, but they are one project, one API service, and one PostgreSQL database.

## Prototype limitations

- Farmer, Agrovet and Admin are mock views selected with the role switcher. There is no authentication or account system.
- Sample shops, phone numbers, listings, prices, reservations and reports are fictional. Stock and prices are not real, and no product is claimed to be certified, genuine or actually available.
- Reservations, inventory changes, shop profile edits, shop verification, issue reports, and crop reports are saved through the shared PostgreSQL backend. They are not forwarded to shops or agrovet accounts.
- The project has no sign-in or roles enforcement. The role switcher is for trying the prototype, not access control. Use only fictional sample information; do not enter sensitive information.
- Crop warnings are based on community reports and are not confirmed diagnoses or pesticide advice. Product listings remain fictional sample data and should not be treated as a treatment recommendation.

The interface is built with React, Vite, JavaScript and responsive CSS.
