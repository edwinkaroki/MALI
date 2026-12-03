# MALI agritech demo

MALI is a mobile-first Kenyan agritech prototype for checking sample agrovet listings, requesting pickup reservations, managing a shop's inventory, and reviewing demo network activity.

## Run locally

Requirements: Node.js 20.19+ and pnpm.

Install dependencies once:

```bash
pnpm install
```

Start the backend and frontend in separate terminals from the project folder:

```bash
pnpm backend
```

```bash
pnpm dev
```

Vite prints the local development URL when it starts. To create and preview a static production build:

```bash
pnpm build
pnpm preview
```

The backend listens on `http://127.0.0.1:3001`; Vite forwards `/api` requests to it. On first start, the backend creates `server/data.json` with the sample data. The file is local and ignored by Git. Use **Reset demo data** in the app to restore the samples. Saves include a data version check; if another session saves first, the app reloads the latest saved data and asks you to repeat your change.

## Prototype limitations

- Farmer, Agrovet and Admin are mock views selected with the role switcher. There is no authentication or account system.
- Sample shops, phone numbers, listings, prices, reservations and reports are fictional. Stock and prices are not real, and no product is claimed to be certified, genuine or actually available.
- Reservations, inventory changes, shop profile edits, shop verification and issue reports are saved by the local backend in `server/data.json`. They are not sent to a shop or an online service.
- The local backend has no sign-in or roles enforcement. The role switcher is for trying the prototype, not access control. Use only fictional sample information; do not enter sensitive information.
- The backend uses a JSON file for local development. It is not set up for public deployment, multiple server instances, payments, messaging or GPS tracking.

The interface is built with React, Vite, JavaScript and responsive CSS.
