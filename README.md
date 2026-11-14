# MALI agritech demo

MALI is a mobile-first Kenyan agritech prototype for checking sample agrovet listings, requesting pickup reservations, managing a shop's inventory, and reviewing demo network activity.

## Run locally

Requirements: Node.js 20.19+ and pnpm.

```bash
pnpm install
pnpm dev
```

Vite prints the local development URL when it starts. To create and preview a static production build:

```bash
pnpm build
pnpm preview
```

## Prototype limitations

- Farmer, Agrovet and Admin are mock views selected with the role switcher. There is no authentication or account system.
- Sample shops, phone numbers, listings, prices, reservations and reports are fictional. Stock and prices are not real, and no product is claimed to be certified, genuine or actually available.
- Reservations, inventory changes, shop profile edits, shop verification and issue reports are simulated in the current browser with `localStorage`. They are not sent to a shop or server.
- Reset demo data restores the seed data in this browser. Do not enter sensitive information.
- There is no backend, API, payment, messaging, GPS tracking or database. The small data utility in `src/data.js` is the seam for a future API-backed service.

The interface is built with React, Vite, JavaScript and responsive CSS.
