import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Pool } from 'pg';
import type { PoolClient } from 'pg';
import { createHash } from 'node:crypto';
import { access, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { validateDemoData, type DemoData } from './validate-demo-data.js';

const schemaSql = `
  CREATE TABLE IF NOT EXISTS "CropReport" (
    id SERIAL PRIMARY KEY,
    crop TEXT NOT NULL,
    symptoms TEXT NOT NULL,
    location TEXT NOT NULL,
    ward TEXT NOT NULL,
    "possibleCause" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT NOW()
  );
  CREATE TABLE IF NOT EXISTS mali_meta (
    id SMALLINT PRIMARY KEY CHECK (id = 1),
    revision BIGINT NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS mali_shop (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    county TEXT NOT NULL,
    locality TEXT NOT NULL,
    hours TEXT NOT NULL,
    phone TEXT NOT NULL,
    directions TEXT NOT NULL,
    verified BOOLEAN NOT NULL DEFAULT FALSE
  );
  CREATE TABLE IF NOT EXISTS mali_product (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    pack_size TEXT NOT NULL,
    description TEXT
  );
  CREATE TABLE IF NOT EXISTS mali_inventory (
    id TEXT PRIMARY KEY,
    shop_id TEXT NOT NULL REFERENCES mali_shop(id),
    product_id TEXT NOT NULL REFERENCES mali_product(id),
    quantity INTEGER NOT NULL CHECK (quantity >= 0),
    price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
    updated_at TIMESTAMPTZ NOT NULL
  );
  CREATE TABLE IF NOT EXISTS mali_reservation (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    farmer_name TEXT NOT NULL,
    farmer_phone TEXT NOT NULL,
    shop_id TEXT NOT NULL REFERENCES mali_shop(id),
    inventory_id TEXT NOT NULL REFERENCES mali_inventory(id),
    product_id TEXT NOT NULL REFERENCES mali_product(id),
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    status TEXT NOT NULL CHECK (status IN ('Requested', 'Confirmed', 'Collected', 'Cancelled', 'Unavailable', 'Expired')),
    created_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
  );
  CREATE TABLE IF NOT EXISTS mali_issue (
    id TEXT PRIMARY KEY,
    shop_id TEXT NOT NULL REFERENCES mali_shop(id),
    inventory_id TEXT REFERENCES mali_inventory(id),
    reservation_id TEXT REFERENCES mali_reservation(id),
    type TEXT NOT NULL,
    details TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('Open', 'Resolved')),
    created_at TIMESTAMPTZ NOT NULL
  );
  INSERT INTO mali_meta (id, revision) VALUES (1, 0) ON CONFLICT (id) DO NOTHING;
`;

@Injectable()
export class MaliDataService implements OnModuleInit, OnModuleDestroy {
  private readonly pool = new Pool({
    connectionString: process.env['DATABASE_URL'],
    max: 10,
  });

  async onModuleInit() {
    if (!process.env['DATABASE_URL']) {
      throw new InternalServerErrorException('DATABASE_URL is not configured.');
    }
    const client = await this.pool.connect();
    try {
      await client.query(schemaSql);
      await client.query('BEGIN');
      try {
        await client.query('SELECT revision FROM mali_meta WHERE id = 1 FOR UPDATE');
        const result = await client.query<{ count: string }>(
          'SELECT COUNT(*)::text AS count FROM mali_shop',
        );
        if (Number(result.rows[0]?.count) === 0) {
          const seed = await this.loadInitialData();
          const errors = validateDemoData(seed);
          if (errors.length) {
            throw new InternalServerErrorException(
              `MALI seed data is invalid: ${errors[0]}`,
            );
          }
          await this.insertData(client, seed as DemoData);
          await client.query('UPDATE mali_meta SET revision = revision + 1 WHERE id = 1');
        }
        await client.query('COMMIT');
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      }
    } finally {
      client.release();
    }
  }

  async onModuleDestroy() {
    await this.pool.end();
  }

  etagFor(data: DemoData) {
    return `"${createHash('sha256').update(JSON.stringify(data)).digest('hex')}"`;
  }

  async findAll() {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      const data = await this.readData(client);
      await client.query('COMMIT');
      return data;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async replace(data: unknown, expectedEtag?: string) {
    const errors = validateDemoData(data);
    if (errors.length) {
      throw new BadRequestException({
        message: 'The data could not be saved.',
        details: errors,
      });
    }
    if (!expectedEtag) throw new BadRequestException('Reload the data before saving.');

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT revision FROM mali_meta WHERE id = 1 FOR UPDATE');
      const current = await this.readData(client);
      if (this.etagFor(current) !== expectedEtag) {
        throw new ConflictException('The data changed in another session. Reload and try again.');
      }
      await this.insertData(client, data as DemoData);
      await client.query('UPDATE mali_meta SET revision = revision + 1 WHERE id = 1');
      const saved = await this.readData(client);
      await client.query('COMMIT');
      return this.etagFor(saved);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async reset() {
    const seed = await this.loadInitialData(true);
    const errors = validateDemoData(seed);
    if (errors.length) throw new InternalServerErrorException(`MALI seed data is invalid: ${errors[0]}`);

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT revision FROM mali_meta WHERE id = 1 FOR UPDATE');
      await this.insertData(client, seed as DemoData);
      await client.query('UPDATE mali_meta SET revision = revision + 1 WHERE id = 1');
      const saved = await this.readData(client);
      await client.query('COMMIT');
      return { data: saved, etag: this.etagFor(saved) };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  private async loadInitialData(forceSample = false) {
    const legacyPath = resolve(process.cwd(), '../server/data.json');
    if (!forceSample) {
      try {
        const legacy = JSON.parse(await readFile(legacyPath, 'utf8')) as unknown;
        const errors = validateDemoData(legacy);
        if (errors.length) {
          throw new InternalServerErrorException(
            `Existing MALI data could not be migrated: ${errors[0]}`,
          );
        }
        return legacy;
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
    }

    const seedCandidates = [
      resolve(process.cwd(), '../src/data.js'),
      resolve(process.cwd(), 'src/data.js'),
    ];
    const resolvedSeedPath = await this.findSeedModule(seedCandidates);
    if (!resolvedSeedPath) {
      throw new InternalServerErrorException('MALI sample data could not be found.');
    }
    const seedModule = (await import(pathToFileURL(resolvedSeedPath).href)) as {
      createSeedData?: () => unknown;
    };
    if (typeof seedModule.createSeedData !== 'function') {
      throw new InternalServerErrorException('MALI sample data could not be loaded.');
    }
    return seedModule.createSeedData();
  }

  private async findSeedModule(candidates: string[]) {
    for (const candidate of candidates) {
      try {
        await access(candidate);
        return candidate;
      } catch {
        // Try the next supported project layout.
      }
    }
    return null;
  }

  private async readData(client: PoolClient): Promise<DemoData> {
    const [shops, products, inventory, reservations, issues] = await Promise.all([
      client.query(
        'SELECT id, name, county, locality, hours, phone, directions, verified FROM mali_shop ORDER BY id',
      ),
      client.query(
        'SELECT id, name, category, pack_size AS "packSize", description FROM mali_product ORDER BY id',
      ),
      client.query(
        'SELECT id, shop_id AS "shopId", product_id AS "productId", quantity, price, updated_at AS "updatedAt" FROM mali_inventory ORDER BY id',
      ),
      client.query(
        'SELECT id, code, farmer_name AS "farmerName", farmer_phone AS "farmerPhone", shop_id AS "shopId", inventory_id AS "inventoryId", product_id AS "productId", quantity, status, created_at AS "createdAt", expires_at AS "expiresAt" FROM mali_reservation ORDER BY created_at DESC, id',
      ),
      client.query(
        'SELECT id, shop_id AS "shopId", inventory_id AS "inventoryId", reservation_id AS "reservationId", type, details, status, created_at AS "createdAt" FROM mali_issue ORDER BY created_at DESC, id',
      ),
    ]);
    return {
      shops: shops.rows,
      products: products.rows,
      inventory: inventory.rows.map((row) => ({ ...row, price: Number(row.price) })),
      reservations: reservations.rows,
      issues: issues.rows,
    } as DemoData;
  }

  private async insertData(client: PoolClient, data: DemoData) {
    await client.query('DELETE FROM mali_issue');
    await client.query('DELETE FROM mali_reservation');
    await client.query('DELETE FROM mali_inventory');
    await client.query('DELETE FROM mali_product');
    await client.query('DELETE FROM mali_shop');

    for (const shop of data.shops) {
      await client.query(
        'INSERT INTO mali_shop (id, name, county, locality, hours, phone, directions, verified) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        [shop.id, shop.name, shop.county, shop.locality, shop.hours, shop.phone, shop.directions, shop.verified],
      );
    }
    for (const product of data.products) {
      await client.query(
        'INSERT INTO mali_product (id, name, category, pack_size, description) VALUES ($1,$2,$3,$4,$5)',
        [product.id, product.name, product.category, product.packSize, product.description ?? null],
      );
    }
    for (const listing of data.inventory) {
      await client.query(
        'INSERT INTO mali_inventory (id, shop_id, product_id, quantity, price, updated_at) VALUES ($1,$2,$3,$4,$5,$6)',
        [listing.id, listing.shopId, listing.productId, listing.quantity, listing.price, listing.updatedAt],
      );
    }
    for (const reservation of data.reservations) {
      await client.query(
        'INSERT INTO mali_reservation (id, code, farmer_name, farmer_phone, shop_id, inventory_id, product_id, quantity, status, created_at, expires_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)',
        [reservation.id, reservation.code, reservation.farmerName, reservation.farmerPhone, reservation.shopId, reservation.inventoryId, reservation.productId, reservation.quantity, reservation.status, reservation.createdAt, reservation.expiresAt],
      );
    }
    for (const issue of data.issues) {
      await client.query(
        'INSERT INTO mali_issue (id, shop_id, inventory_id, reservation_id, type, details, status, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',
        [issue.id, issue.shopId, issue.inventoryId ?? null, issue.reservationId ?? null, issue.type, issue.details, issue.status, issue.createdAt],
      );
    }
  }
}
