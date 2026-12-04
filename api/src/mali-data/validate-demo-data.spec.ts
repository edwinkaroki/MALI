import { describe, expect, it } from 'vitest';
import { createSeedData } from '../../../src/data.js';
import { validateDemoData, type DemoData } from './validate-demo-data.js';

function createValidPayload(): DemoData {
  const now = new Date();
  const future = new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString();
  const past = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();

  return {
    shops: [
      {
        id: 'shop-1',
        name: 'Kijani Farm Supplies',
        county: 'Kiambu',
        locality: 'Ruiru',
        hours: 'Mon-Sat, 8am-6pm',
        phone: '+254700000101',
        directions: 'Near Ruiru market',
        verified: true,
      },
    ],
    products: [
      {
        id: 'prod-1',
        name: 'DAP Fertilizer',
        category: 'Fertilizers',
        packSize: '50 kg',
        description: 'Planting fertilizer',
      },
    ],
    inventory: [
      {
        id: 'inv-1',
        shopId: 'shop-1',
        productId: 'prod-1',
        quantity: 5,
        price: 3800,
        updatedAt: past,
      },
    ],
    reservations: [
      {
        id: 'res-1',
        code: 'ML-1001',
        farmerName: 'Grace Wanjiku',
        farmerPhone: '+254711000111',
        shopId: 'shop-1',
        inventoryId: 'inv-1',
        productId: 'prod-1',
        quantity: 3,
        status: 'Requested',
        createdAt: past,
        expiresAt: future,
      },
    ],
    issues: [
      {
        id: 'iss-1',
        shopId: 'shop-1',
        inventoryId: 'inv-1',
        reservationId: 'res-1',
        type: 'Stock mismatch',
        details: 'Shelf stock checked.',
        status: 'Open',
        createdAt: past,
      },
    ],
  };
}

describe('validateDemoData', () => {
  it('accepts the application seed data', () => {
    expect(validateDemoData(createSeedData())).toEqual([]);
  });

  it('rejects non-object root values and missing collections', () => {
    expect(validateDemoData(null)).toEqual(['Expected a data object.']);
    expect(validateDemoData([])).toEqual(['Expected a data object.']);
    expect(validateDemoData({ shops: [] })).toEqual([
      'products must be an array.',
      'inventory must be an array.',
      'reservations must be an array.',
      'issues must be an array.',
    ]);
  });

  it('rejects duplicate ids and dangling shop/product references', () => {
    const payload = createValidPayload();
    payload.shops.push({ ...payload.shops[0] });
    payload.inventory[0].shopId = 'missing-shop';
    payload.inventory[0].productId = 'missing-prod';

    const errors = validateDemoData(payload);
    expect(errors).toContain('shops[1].id must be unique.');
    expect(errors).toContain('inventory[0].shopId must reference a shop.');
    expect(errors).toContain('inventory[0].productId must reference a product.');
  });

  it('rejects negative inventory quantities, non-finite prices, and invalid dates', () => {
    const payload = createValidPayload();
    payload.inventory[0].quantity = -1;
    payload.inventory[0].price = Number.NaN;
    payload.inventory[0].updatedAt = 'not-a-date';

    const errors = validateDemoData(payload);
    expect(errors).toContain('inventory[0].quantity must be a non-negative whole number.');
    expect(errors).toContain('inventory[0].price must be a non-negative number.');
    expect(errors).toContain('inventory[0].updatedAt must be a valid date.');
  });

  it('prevents active unexpired reservations from overselling available inventory', () => {
    const payload = createValidPayload();
    const future = new Date(Date.now() + 3600_000).toISOString();
    payload.inventory[0].quantity = 5;
    payload.reservations = [
      {
        ...payload.reservations[0],
        id: 'res-1',
        code: 'ML-1001',
        quantity: 3,
        status: 'Requested',
        expiresAt: future,
      },
      {
        ...payload.reservations[0],
        id: 'res-2',
        code: 'ML-1002',
        quantity: 3,
        status: 'Confirmed',
        expiresAt: future,
      },
    ];

    expect(validateDemoData(payload)).toContain(
      'Active reservations for listing inv-1 exceed its available quantity.',
    );
  });

  it('ignores expired and terminal reservations when checking active stock capacity', () => {
    const payload = createValidPayload();
    const past = new Date(Date.now() - 3600_000).toISOString();
    const future = new Date(Date.now() + 3600_000).toISOString();
    payload.inventory[0].quantity = 4;
    payload.reservations = [
      {
        ...payload.reservations[0],
        id: 'res-1',
        code: 'ML-2001',
        quantity: 4,
        status: 'Confirmed',
        expiresAt: future,
      },
      {
        ...payload.reservations[0],
        id: 'res-expired',
        code: 'ML-2002',
        quantity: 4,
        status: 'Requested',
        expiresAt: past,
      },
      {
        ...payload.reservations[0],
        id: 'res-cancelled',
        code: 'ML-2003',
        quantity: 4,
        status: 'Cancelled',
        expiresAt: future,
      },
      {
        ...payload.reservations[0],
        id: 'res-collected',
        code: 'ML-2004',
        quantity: 4,
        status: 'Collected',
        expiresAt: future,
      },
    ];

    expect(validateDemoData(payload)).toEqual([]);
  });

  it('enforces cross-entity shop consistency on reservations and issues', () => {
    const payload = createValidPayload();
    payload.shops.push({
      ...payload.shops[0],
      id: 'shop-2',
      name: 'Other Agrovet',
    });
    payload.reservations.push({
      ...payload.reservations[0],
      id: 'res-2',
      code: 'ML-2002',
      shopId: 'shop-2',
    });
    payload.issues[0].shopId = 'shop-2';

    const errors = validateDemoData(payload);
    expect(errors).toContain("reservations[1] must match its listing's shop and product.");
    expect(errors).toContain('issues[0].inventoryId must belong to its shop.');
    expect(errors).toContain('issues[0].reservationId must belong to its shop.');
  });

  it('rejects duplicate reservation codes and unsupported statuses', () => {
    const payload = createValidPayload();
    const future = new Date(Date.now() + 3600_000).toISOString();
    payload.reservations.push({
      ...payload.reservations[0],
      id: 'res-2',
      quantity: 1,
      status: 'PendingApproval',
      expiresAt: future,
    });
    payload.issues[0].status = 'Closed';

    const errors = validateDemoData(payload);
    expect(errors).toContain('reservations[1].code must be unique.');
    expect(errors).toContain('reservations[1].status is not supported.');
    expect(errors).toContain('issues[0].status is not supported.');
  });
});
