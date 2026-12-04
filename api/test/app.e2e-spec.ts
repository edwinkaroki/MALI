import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DemoData } from '../src/mali-data/validate-demo-data.js';

type StoredReport = {
  id: number;
  crop: string;
  symptoms: string;
  location: string;
  ward: string;
  possibleCause?: string | null;
  createdAt: string;
};

let mockDbData: DemoData;
let mockReports: StoredReport[] = [];
let nextReportId = 1;

function resetInMemoryData() {
  const now = new Date('2026-12-01T08:00:00.000Z').toISOString();
  const future = new Date(Date.now() + 3600_000).toISOString();
  mockDbData = {
    shops: [
      {
        id: 'shop-kiambu',
        name: 'Kijani Farm Supplies',
        county: 'Kiambu',
        locality: 'Ruiru',
        hours: 'Mon-Sat, 8am-6pm',
        phone: '+254700000101',
        directions: 'Along Thika Road',
        verified: true,
      },
    ],
    products: [
      {
        id: 'prod-dap',
        name: 'DAP Fertilizer',
        category: 'Fertilizers',
        packSize: '50 kg',
        description: 'Planting fertilizer',
      },
    ],
    inventory: [
      {
        id: 'inv-1',
        shopId: 'shop-kiambu',
        productId: 'prod-dap',
        quantity: 12,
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
        shopId: 'shop-kiambu',
        inventoryId: 'inv-1',
        productId: 'prod-dap',
        quantity: 2,
        status: 'Requested',
        createdAt: now,
        expiresAt: future,
      },
    ],
    issues: [],
  };
  mockReports = [];
  nextReportId = 1;
}

vi.mock('pg', () => ({
  Pool: class MockPool {
    async connect() {
      let stagedData: DemoData | null = null;
      return {
        async query(sql: string) {
          if (sql === 'BEGIN' || sql.startsWith('BEGIN ')) {
            stagedData = structuredClone(mockDbData);
            return { rows: [] };
          }
          if (sql === 'COMMIT') {
            if (stagedData) mockDbData = stagedData;
            stagedData = null;
            return { rows: [] };
          }
          if (sql === 'ROLLBACK') {
            stagedData = null;
            return { rows: [] };
          }
          const active = stagedData ?? mockDbData;
          if (sql.includes('FROM mali_shop')) return { rows: active.shops };
          if (sql.includes('FROM mali_product')) return { rows: active.products };
          if (sql.includes('FROM mali_inventory')) {
            return {
              rows: active.inventory.map((row) => ({ ...row, price: String(row.price) })),
            };
          }
          if (sql.includes('FROM mali_reservation')) return { rows: active.reservations };
          if (sql.includes('FROM mali_issue')) return { rows: active.issues };
          if (sql.startsWith('DELETE FROM mali_')) {
            if (stagedData) {
              if (sql.includes('mali_issue')) stagedData.issues = [];
              if (sql.includes('mali_reservation')) stagedData.reservations = [];
              if (sql.includes('mali_inventory')) stagedData.inventory = [];
              if (sql.includes('mali_product')) stagedData.products = [];
              if (sql.includes('mali_shop')) stagedData.shops = [];
            }
            return { rows: [] };
          }
          if (sql.startsWith('INSERT INTO mali_shop') && stagedData) {
            return { rows: [] };
          }
          return { rows: [] };
        },
        release() {},
      };
    }
    async end() {}
  },
}));

vi.mock('../src/prisma/db.js', () => ({
  db: {
    orm: {
      public: {
        CropReport: {
          async create(data: Omit<StoredReport, 'id' | 'createdAt'>) {
            const record: StoredReport = {
              id: nextReportId++,
              ...data,
              createdAt: new Date().toISOString(),
            };
            mockReports.push(record);
            return record;
          },
          async all() {
            return [...mockReports];
          },
          where(filter: { ward?: string; id?: number }) {
            return {
              async all() {
                if (filter.ward !== undefined) {
                  return mockReports.filter((r) => r.ward === filter.ward);
                }
                return [...mockReports];
              },
              async delete() {
                const index = mockReports.findIndex((r) => r.id === filter.id);
                if (index === -1) return null;
                const [removed] = mockReports.splice(index, 1);
                return removed;
              },
            };
          },
        },
      },
    },
  },
}));

vi.mock('@google/genai', () => ({
  GoogleGenAI: class MockGoogleGenAI {
    models = {
      generateContent: async () => ({
        text: JSON.stringify({
          crop: 'Potato',
          symptoms: 'Dark spots on leaves',
          possibleCause: 'Possible leaf spot',
        }),
      }),
    };
  },
  Type: {
    OBJECT: 'OBJECT',
    STRING: 'STRING',
  },
}));

const { AppModule } = await import('../src/app.module.js');
const { MaliDataService } = await import('../src/mali-data/mali-data.service.js');

describe('MALI & Shamba Alert API (e2e)', () => {
  let app: INestApplication;
  let maliDataService: InstanceType<typeof MaliDataService>;

  beforeAll(async () => {
    resetInMemoryData();
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MaliDataService)
      .useValue({
        etagFor(data: DemoData) {
          return MaliDataService.prototype.etagFor(data);
        },
        async findAll() {
          return structuredClone(mockDbData);
        },
        async replace(data: unknown, expectedEtag?: string) {
          const svc = new MaliDataService();
          const { validateDemoData } = await import('../src/mali-data/validate-demo-data.js');
          const { BadRequestException, ConflictException } = await import('@nestjs/common');
          const errors = validateDemoData(data);
          if (errors.length) {
            throw new BadRequestException({
              message: 'The data could not be saved.',
              details: errors,
            });
          }
          if (!expectedEtag) throw new BadRequestException('Reload the data before saving.');
          if (svc.etagFor(mockDbData) !== expectedEtag) {
            throw new ConflictException(
              'The data changed in another session. Reload and try again.',
            );
          }
          mockDbData = structuredClone(data as DemoData);
          return svc.etagFor(mockDbData);
        },
        async reset() {
          const svc = new MaliDataService();
          resetInMemoryData();
          return {
            data: structuredClone(mockDbData),
            etag: svc.etagFor(mockDbData),
          };
        },
      })
      .compile();

    app = moduleRef.createNestApplication();
    maliDataService = moduleRef.get(MaliDataService);
    await app.init();
  });

  beforeEach(() => {
    resetInMemoryData();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/health returns service status', async () => {
    await request(app.getHttpServer()).get('/api/health').expect(200).expect({ ok: true });
  });

  it('enforces ETag optimistic concurrency and validation on /api/data', async () => {
    const initial = await request(app.getHttpServer()).get('/api/data').expect(200);
    const etag = initial.headers['etag'];
    expect(etag).toBeTruthy();

    // Missing If-Match header -> 400
    await request(app.getHttpServer())
      .put('/api/data')
      .send(initial.body)
      .expect(400);

    // Stale If-Match header -> 409 Conflict
    await request(app.getHttpServer())
      .put('/api/data')
      .set('if-match', '"stale-etag"')
      .send(initial.body)
      .expect(409);

    // Oversold inventory -> 400
    const oversold = structuredClone(initial.body) as DemoData;
    oversold.inventory[0].quantity = 1;
    await request(app.getHttpServer())
      .put('/api/data')
      .set('if-match', etag)
      .send(oversold)
      .expect(400);

    // Valid update with matching ETag -> 200 + updated ETag
    const validUpdate = structuredClone(initial.body) as DemoData;
    validUpdate.inventory[0].quantity = 20;
    const saved = await request(app.getHttpServer())
      .put('/api/data')
      .set('if-match', etag)
      .send(validUpdate)
      .expect(200);

    expect(saved.body).toEqual({ ok: true });
    expect(saved.headers['etag']).toBe(maliDataService.etagFor(validUpdate));
  });

  it('POST /api/reset restores seed state and returns a fresh ETag', async () => {
    const res = await request(app.getHttpServer()).post('/api/reset').expect(201);
    expect(res.headers['etag']).toBeTruthy();
    expect(res.body.shops).toHaveLength(1);
  });

  it('validates crop reports, triggers ward alerts at >= 3 reports, and handles deletion', async () => {
    // Reject non-object or empty fields
    await request(app.getHttpServer()).post('/crop-reports').send(['bad']).expect(400);
    await request(app.getHttpServer())
      .post('/crop-reports')
      .send({ crop: 'Maize', symptoms: '', location: 'Ruiru', ward: 'Biashara' })
      .expect(400);

    // Create 3 matching maize reports in Biashara
    for (let i = 0; i < 3; i += 1) {
      const created = await request(app.getHttpServer())
        .post('/crop-reports')
        .send({
          crop: 'Maize',
          symptoms: 'Shot holes on leaves',
          location: `Farm ${i + 1}`,
          ward: 'Biashara',
        })
        .expect(201);
      expect(created.body.possibleCause).toContain('fall armyworm');
    }

    const alerts = await request(app.getHttpServer())
      .get('/crop-reports/alerts?ward=biashara')
      .expect(200);
    expect(alerts.body).toHaveLength(1);
    expect(alerts.body[0]).toMatchObject({
      crop: 'Maize',
      ward: 'Biashara',
      count: 3,
    });

    // Invalid id -> 400; missing id -> 404; existing id -> 200
    await request(app.getHttpServer()).delete('/crop-reports/abc').expect(400);
    await request(app.getHttpServer()).delete('/crop-reports/999').expect(404);
    await request(app.getHttpServer()).delete('/crop-reports/1').expect(200);
  });

  it('validates photo upload MIME type and returns AI draft when configured', async () => {
    await request(app.getHttpServer()).post('/crop-reports/analyze-photo').expect(400);

    await request(app.getHttpServer())
      .post('/crop-reports/analyze-photo')
      .attach('photo', Buffer.from('not an image'), {
        filename: 'notes.txt',
        contentType: 'text/plain',
      })
      .expect(400);

    const prevKey = process.env['GEMINI_API_KEY'];
    process.env['GEMINI_API_KEY'] = 'test-key';
    try {
      const res = await request(app.getHttpServer())
        .post('/crop-reports/analyze-photo')
        .attach('photo', Buffer.from([0x89, 0x50, 0x4e, 0x47]), {
          filename: 'leaf.png',
          contentType: 'image/png',
        })
        .expect(201);

      expect(res.body).toEqual({
        crop: 'Potato',
        symptoms: 'Dark spots on leaves',
        possibleCause: 'Possible leaf spot',
      });
    } finally {
      if (prevKey === undefined) delete process.env['GEMINI_API_KEY'];
      else process.env['GEMINI_API_KEY'] = prevKey;
    }
  });
});
