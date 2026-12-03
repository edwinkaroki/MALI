export type DemoRecord = Record<string, unknown> & { id: string };

export type DemoData = {
  shops: DemoRecord[];
  products: DemoRecord[];
  inventory: DemoRecord[];
  reservations: DemoRecord[];
  issues: DemoRecord[];
};

const collections = ['shops', 'products', 'inventory', 'reservations', 'issues'] as const;
const reservationStatuses = new Set([
  'Requested',
  'Confirmed',
  'Collected',
  'Cancelled',
  'Unavailable',
  'Expired',
]);
const issueStatuses = new Set(['Open', 'Resolved']);

export function validateDemoData(value: unknown): string[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return ['Expected a data object.'];
  }

  const data = value as Record<string, unknown>;
  const errors: string[] = [];
  for (const collection of collections) {
    if (!Array.isArray(data[collection])) errors.push(`${collection} must be an array.`);
  }
  if (errors.length) return errors;

  type RecordRow = Record<string, unknown>;
  const rows = Object.fromEntries(
    collections.map((collection) => [collection, data[collection] as RecordRow[]]),
  ) as Record<string, RecordRow[]>;
  const ids: Record<string, Set<string>> = {};

  for (const collection of collections) {
    const collectionIds = new Set<string>();
    rows[collection].forEach((row, index) => {
      const path = `${collection}[${index}]`;
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        errors.push(`${path} must be an object.`);
        return;
      }
      if (typeof row.id !== 'string' || !row.id.trim()) {
        errors.push(`${path}.id must be a non-empty string.`);
      } else if (collectionIds.has(row.id)) {
        errors.push(`${path}.id must be unique.`);
      } else {
        collectionIds.add(row.id);
      }
    });
    ids[collection] = collectionIds;
  }

  const shops = ids.shops;
  const products = ids.products;
  const listings = new Map(
    rows.inventory.filter((row) => row && typeof row === 'object').map((row) => [row.id, row]),
  );
  const reservations = new Map(
    rows.reservations.filter((row) => row && typeof row === 'object').map((row) => [row.id, row]),
  );
  const codes = new Set<string>();
  const activeQuantities = new Map<string, number>();

  function nonEmpty(row: RecordRow, field: string, path: string) {
    if (typeof row[field] !== 'string' || !row[field].trim()) {
      errors.push(`${path}.${field} must be a non-empty string.`);
    }
  }

  rows.shops.forEach((shop, index) => {
    if (!shop || typeof shop !== 'object' || Array.isArray(shop)) return;
    const path = `shops[${index}]`;
    for (const field of ['name', 'county', 'locality', 'hours', 'phone', 'directions']) {
      nonEmpty(shop, field, path);
    }
    if (typeof shop.verified !== 'boolean') errors.push(`${path}.verified must be true or false.`);
  });

  rows.products.forEach((product, index) => {
    if (!product || typeof product !== 'object' || Array.isArray(product)) return;
    const path = `products[${index}]`;
    for (const field of ['name', 'category', 'packSize']) nonEmpty(product, field, path);
    if (product.description != null && typeof product.description !== 'string') {
      errors.push(`${path}.description must be text.`);
    }
  });

  rows.inventory.forEach((listing, index) => {
    if (!listing || typeof listing !== 'object' || Array.isArray(listing)) return;
    const path = `inventory[${index}]`;
    if (!shops.has(listing.shopId as string)) errors.push(`${path}.shopId must reference a shop.`);
    if (!products.has(listing.productId as string)) errors.push(`${path}.productId must reference a product.`);
    if (!Number.isInteger(listing.quantity) || Number(listing.quantity) < 0) {
      errors.push(`${path}.quantity must be a non-negative whole number.`);
    }
    if (typeof listing.price !== 'number' || !Number.isFinite(listing.price) || listing.price < 0) {
      errors.push(`${path}.price must be a non-negative number.`);
    }
    if (typeof listing.updatedAt !== 'string' || Number.isNaN(Date.parse(listing.updatedAt))) {
      errors.push(`${path}.updatedAt must be a valid date.`);
    }
  });

  rows.reservations.forEach((reservation, index) => {
    if (!reservation || typeof reservation !== 'object' || Array.isArray(reservation)) return;
    const path = `reservations[${index}]`;
    for (const field of ['code', 'farmerName', 'farmerPhone', 'shopId', 'inventoryId', 'productId']) {
      nonEmpty(reservation, field, path);
    }
    const listing = listings.get(reservation.inventoryId);
    if (!shops.has(reservation.shopId as string)) errors.push(`${path}.shopId must reference a shop.`);
    if (!products.has(reservation.productId as string)) errors.push(`${path}.productId must reference a product.`);
    if (!listing) errors.push(`${path}.inventoryId must reference a listing.`);
    else if (listing.shopId !== reservation.shopId || listing.productId !== reservation.productId) {
      errors.push(`${path} must match its listing's shop and product.`);
    }
    if (!Number.isInteger(reservation.quantity) || Number(reservation.quantity) < 1) {
      errors.push(`${path}.quantity must be a positive whole number.`);
    }
    if (!reservationStatuses.has(reservation.status as string)) errors.push(`${path}.status is not supported.`);
    for (const field of ['createdAt', 'expiresAt']) {
      if (typeof reservation[field] !== 'string' || Number.isNaN(Date.parse(reservation[field] as string))) {
        errors.push(`${path}.${field} must be a valid date.`);
      }
    }
    const code = reservation.code as string;
    if (code && codes.has(code)) errors.push(`${path}.code must be unique.`);
    codes.add(code);

    if (
      ['Requested', 'Confirmed'].includes(reservation.status as string) &&
      Date.parse(reservation.expiresAt as string) > Date.now()
    ) {
      const listingId = reservation.inventoryId as string;
      activeQuantities.set(listingId, (activeQuantities.get(listingId) || 0) + Number(reservation.quantity));
    }
  });

  for (const [listingId, quantity] of activeQuantities) {
    const listing = listings.get(listingId);
    if (listing && quantity > Number(listing.quantity)) {
      errors.push(`Active reservations for listing ${listingId} exceed its available quantity.`);
    }
  }

  rows.issues.forEach((issue, index) => {
    if (!issue || typeof issue !== 'object' || Array.isArray(issue)) return;
    const path = `issues[${index}]`;
    for (const field of ['shopId', 'type', 'details']) nonEmpty(issue, field, path);
    if (!shops.has(issue.shopId as string)) errors.push(`${path}.shopId must reference a shop.`);
    if (!issueStatuses.has(issue.status as string)) errors.push(`${path}.status is not supported.`);
    if (issue.inventoryId != null && !listings.has(issue.inventoryId as string)) {
      errors.push(`${path}.inventoryId must reference a listing.`);
    } else if (
      issue.inventoryId != null &&
      listings.get(issue.inventoryId as string)?.shopId !== issue.shopId
    ) {
      errors.push(`${path}.inventoryId must belong to its shop.`);
    }
    if (issue.reservationId != null && !reservations.has(issue.reservationId as string)) {
      errors.push(`${path}.reservationId must reference a reservation.`);
    } else if (
      issue.reservationId != null &&
      reservations.get(issue.reservationId as string)?.shopId !== issue.shopId
    ) {
      errors.push(`${path}.reservationId must belong to its shop.`);
    }
    if (typeof issue.createdAt !== 'string' || Number.isNaN(Date.parse(issue.createdAt))) {
      errors.push(`${path}.createdAt must be a valid date.`);
    }
  });

  return errors;
}
