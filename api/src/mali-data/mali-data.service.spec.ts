import { BadRequestException, ConflictException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DemoData } from './validate-demo-data.js';

const mockQuery = vi.fn();
const mockRelease = vi.fn();
const mockConnect = vi.fn(async () => ({
  query: mockQuery,
  release: mockRelease,
}));
const mockEnd = vi.fn(async () => {});

vi.mock('pg', () => ({
  Pool: class MockPool {
    connect = mockConnect;
    end = mockEnd;
  },
}));

const { MaliDataService } = await import('./mali-data.service.js');

function sampleData(quantity = 10): DemoData {
  const now = new Date('2026-12-01T08:00:00.000Z').toISOString();
  const future = new Date(Date.now() + 3600_000).toISOString();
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
        quantity,
        price: 3800,
        updatedAt: now,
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
        quantity: 2,
        status: 'Requested',
        createdAt: now,
        expiresAt: future,
      },
    ],
    issues: [],
  };
}

function mockReadQueries(data: DemoData) {
  mockQuery.mockImplementation(async (sql: string) => {
    if (sql.includes('FROM mali_shop')) return { rows: data.shops };
    if (sql.includes('FROM mali_product')) return { rows: data.products };
    if (sql.includes('FROM mali_inventory')) {
      return { rows: data.inventory.map((row) => ({ ...row, price: String(row.price) })) };
    }
    if (sql.includes('FROM mali_reservation')) return { rows: data.reservations };
    if (sql.includes('FROM mali_issue')) return { rows: data.issues };
    return { rows: [] };
  });
}

describe('MaliDataService', () => {
  let service: InstanceType<typeof MaliDataService>;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new MaliDataService();
  });

  it('computes deterministic ETags that change when payload data changes', () => {
    const a = sampleData(10);
    const b = structuredClone(a);
    const c = structuredClone(a);
    c.inventory[0].quantity = 9;

    expect(service.etagFor(a)).toBe(service.etagFor(b));
    expect(service.etagFor(a)).not.toBe(service.etagFor(c));
    expect(service.etagFor(a)).toMatch(/^"[a-f0-9]{64}"$/);
  });

  it('rejects invalid payloads before touching the database', async () => {
    await expect(service.replace({ shops: [] }, '"abc"')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(mockConnect).not.toHaveBeenCalled();
  });

  it('rejects saves without an If-Match ETag', async () => {
    await expect(service.replace(sampleData(), undefined)).rejects.toThrow(
      'Reload the data before saving.',
    );
    expect(mockConnect).not.toHaveBeenCalled();
  });

  it('throws ConflictException and rolls back when ETag does not match current DB state', async () => {
    const currentInDb = sampleData(10);
    const incoming = sampleData(12);
    mockReadQueries(currentInDb);

    await expect(service.replace(incoming, '"stale-etag"')).rejects.toBeInstanceOf(
      ConflictException,
    );

    const executedSql = mockQuery.mock.calls.map(([sql]) => String(sql));
    expect(executedSql).toContain('BEGIN');
    expect(executedSql).toContain('SELECT revision FROM mali_meta WHERE id = 1 FOR UPDATE');
    expect(executedSql).toContain('ROLLBACK');
    expect(executedSql).not.toContain('COMMIT');
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  it('updates tables, increments revision, and returns new ETag on matching If-Match', async () => {
    const currentInDb = sampleData(10);
    const updated = sampleData(14);
    const currentEtag = service.etagFor(currentInDb);

    let phase: 'before' | 'after' = 'before';
    mockQuery.mockImplementation(async (sql: string) => {
      const source = phase === 'before' ? currentInDb : updated;
      if (sql.includes('UPDATE mali_meta SET revision')) {
        phase = 'after';
        return { rows: [] };
      }
      if (sql.includes('FROM mali_shop')) return { rows: source.shops };
      if (sql.includes('FROM mali_product')) return { rows: source.products };
      if (sql.includes('FROM mali_inventory')) {
        return { rows: source.inventory.map((row) => ({ ...row, price: String(row.price) })) };
      }
      if (sql.includes('FROM mali_reservation')) return { rows: source.reservations };
      if (sql.includes('FROM mali_issue')) return { rows: source.issues };
      return { rows: [] };
    });

    const nextEtag = await service.replace(updated, currentEtag);
    expect(nextEtag).toBe(service.etagFor(updated));
    expect(nextEtag).not.toBe(currentEtag);

    const executedSql = mockQuery.mock.calls.map(([sql]) => String(sql));
    expect(executedSql).toContain('COMMIT');
    expect(executedSql).not.toContain('ROLLBACK');
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });

  it('reads data in a repeatable-read read-only transaction and converts numeric prices', async () => {
    const expected = sampleData(7);
    mockReadQueries(expected);

    const result = await service.findAll();
    expect(result.inventory[0].price).toBe(3800);
    expect(typeof result.inventory[0].price).toBe('number');
    expect(mockQuery).toHaveBeenCalledWith('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    expect(mockQuery).toHaveBeenCalledWith('COMMIT');
    expect(mockRelease).toHaveBeenCalledTimes(1);
  });
});
