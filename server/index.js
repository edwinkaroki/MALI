import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createSeedData } from "../src/data.js";

const here = dirname(fileURLToPath(import.meta.url));
const dataPath = join(here, "data.json");
const port = Number(process.env.API_PORT || 3001);
const requiredCollections = ["shops", "products", "inventory", "reservations", "issues"];
const reservationStatuses = new Set(["Requested", "Confirmed", "Collected", "Cancelled", "Unavailable", "Expired"]);
const issueStatuses = new Set(["Open", "Resolved"]);
let writeQueue = Promise.resolve();

function validateData(value) {
  const errors = [];
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return ["Expected a data object."];
  }

  for (const collection of requiredCollections) {
    if (!Array.isArray(value[collection])) {
      errors.push(`${collection} must be an array.`);
    }
  }
  if (errors.length) return errors;

  function text(record, field, path) {
    if (typeof record[field] !== "string" || !record[field].trim()) {
      errors.push(`${path}.${field} must be a non-empty string.`);
    }
  }

  function uniqueIds(collection) {
    const ids = new Set();
    value[collection].forEach((record, index) => {
      const path = `${collection}[${index}]`;
      if (!record || typeof record !== "object" || Array.isArray(record)) {
        errors.push(`${path} must be an object.`);
        return;
      }
      text(record, "id", path);
      if (typeof record.id === "string" && record.id.trim()) {
        if (ids.has(record.id)) errors.push(`${path}.id must be unique.`);
        ids.add(record.id);
      }
    });
  }

  requiredCollections.forEach(uniqueIds);
  const shops = new Set(value.shops.map((item) => item?.id));
  const products = new Set(value.products.map((item) => item?.id));
  const listings = new Map(value.inventory.map((item) => [item?.id, item]));
  const codes = new Set();
  const heldQuantities = new Map();

  value.shops.forEach((shop, index) => {
    if (!shop || typeof shop !== "object" || Array.isArray(shop)) return;
    const path = `shops[${index}]`;
    ["name", "county", "locality", "hours", "phone", "directions"].forEach((field) => text(shop, field, path));
    if (typeof shop.verified !== "boolean") errors.push(`${path}.verified must be true or false.`);
  });

  value.products.forEach((product, index) => {
    if (!product || typeof product !== "object" || Array.isArray(product)) return;
    const path = `products[${index}]`;
    ["name", "category", "packSize"].forEach((field) => text(product, field, path));
  });

  value.inventory.forEach((listing, index) => {
    if (!listing || typeof listing !== "object" || Array.isArray(listing)) return;
    const path = `inventory[${index}]`;
    if (!shops.has(listing.shopId)) errors.push(`${path}.shopId must reference a shop.`);
    if (!products.has(listing.productId)) errors.push(`${path}.productId must reference a product.`);
    if (!Number.isInteger(listing.quantity) || listing.quantity < 0) errors.push(`${path}.quantity must be a non-negative whole number.`);
    if (typeof listing.price !== "number" || !Number.isFinite(listing.price) || listing.price < 0) errors.push(`${path}.price must be a non-negative number.`);
    if (typeof listing.updatedAt !== "string" || Number.isNaN(Date.parse(listing.updatedAt))) errors.push(`${path}.updatedAt must be a valid date.`);
  });

  value.reservations.forEach((reservation, index) => {
    if (!reservation || typeof reservation !== "object" || Array.isArray(reservation)) return;
    const path = `reservations[${index}]`;
    ["code", "farmerName", "farmerPhone", "shopId", "inventoryId", "productId"].forEach((field) => text(reservation, field, path));
    const listing = listings.get(reservation.inventoryId);
    if (!shops.has(reservation.shopId)) errors.push(`${path}.shopId must reference a shop.`);
    if (!products.has(reservation.productId)) errors.push(`${path}.productId must reference a product.`);
    if (!listing) errors.push(`${path}.inventoryId must reference a listing.`);
    else if (listing.shopId !== reservation.shopId || listing.productId !== reservation.productId) errors.push(`${path} must match its listing's shop and product.`);
    if (!Number.isInteger(reservation.quantity) || reservation.quantity < 1) errors.push(`${path}.quantity must be a positive whole number.`);
    if (!reservationStatuses.has(reservation.status)) errors.push(`${path}.status is not supported.`);
    for (const field of ["createdAt", "expiresAt"]) {
      if (typeof reservation[field] !== "string" || Number.isNaN(Date.parse(reservation[field]))) errors.push(`${path}.${field} must be a valid date.`);
    }
    if (typeof reservation.code === "string" && reservation.code.trim()) {
      if (codes.has(reservation.code)) errors.push(`${path}.code must be unique.`);
      codes.add(reservation.code);
    }
    if (["Requested", "Confirmed"].includes(reservation.status) && Date.parse(reservation.expiresAt) > Date.now()) {
      heldQuantities.set(reservation.inventoryId, (heldQuantities.get(reservation.inventoryId) || 0) + reservation.quantity);
    }
  });

  for (const [listingId, quantity] of heldQuantities) {
    const listing = listings.get(listingId);
    if (listing && quantity > listing.quantity) {
      errors.push(`Active reservations for listing ${listingId} exceed its available quantity.`);
    }
  }

  value.issues.forEach((issue, index) => {
    if (!issue || typeof issue !== "object" || Array.isArray(issue)) return;
    const path = `issues[${index}]`;
    ["shopId", "type", "details"].forEach((field) => text(issue, field, path));
    if (!shops.has(issue.shopId)) errors.push(`${path}.shopId must reference a shop.`);
    if (!issueStatuses.has(issue.status)) errors.push(`${path}.status is not supported.`);
    if (issue.inventoryId != null && !listings.has(issue.inventoryId)) errors.push(`${path}.inventoryId must reference a listing.`);
    else if (issue.inventoryId != null && listings.get(issue.inventoryId)?.shopId !== issue.shopId) errors.push(`${path}.inventoryId must belong to its shop.`);
    if (issue.reservationId != null && !value.reservations.some((reservation) => reservation?.id === issue.reservationId)) errors.push(`${path}.reservationId must reference a reservation.`);
    else if (issue.reservationId != null && value.reservations.find((reservation) => reservation?.id === issue.reservationId)?.shopId !== issue.shopId) errors.push(`${path}.reservationId must belong to its shop.`);
    if (typeof issue.createdAt !== "string" || Number.isNaN(Date.parse(issue.createdAt))) errors.push(`${path}.createdAt must be a valid date.`);
  });

  return errors;
}

function etagFor(data) {
  return `"${createHash("sha256").update(JSON.stringify(data)).digest("hex")}"`;
}

async function readData(initializeIfMissing = true) {
  let raw;
  try {
    raw = await readFile(dataPath, "utf8");
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    if (!initializeIfMissing) throw new Error("The saved demo data file is missing.");
    const seed = createSeedData();
    await writeData(seed);
    return seed;
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("The saved demo data file is not valid JSON.");
  }
  const errors = validateData(parsed);
  if (errors.length) throw new Error(`The saved demo data is invalid: ${errors[0]}`);
  return parsed;
}

async function persistData(data) {
  const temporaryPath = `${dataPath}.tmp`;
  await writeFile(temporaryPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  await rename(temporaryPath, dataPath);
}

function writeData(data, expectedTag) {
  const operation = writeQueue.then(async () => {
    if (expectedTag !== undefined) {
      const current = await readData(false);
      if (etagFor(current) !== expectedTag) {
        const error = new Error("The data changed since it was loaded.");
        error.status = 409;
        throw error;
      }
    }
    await persistData(data);
  });
  writeQueue = operation.catch(() => {});
  return operation;
}

async function readBody(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 1_000_000) throw new Error("Request body is too large.");
  }
  return JSON.parse(body || "{}");
}

function send(response, status, value, headers = {}) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8", ...headers });
  response.end(JSON.stringify(value));
}

const server = createServer(async (request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  try {
    if (request.method === "GET" && path === "/api/health") {
      return send(response, 200, { ok: true });
    }
    if (request.method === "GET" && path === "/api/data") {
      const data = await readData();
      return send(response, 200, data, { etag: etagFor(data) });
    }
    if (request.method === "PUT" && path === "/api/data") {
      const data = await readBody(request);
      const errors = validateData(data);
      if (errors.length) {
        return send(response, 422, { error: "The data could not be saved.", details: errors });
      }
      const expectedTag = request.headers["if-match"];
      if (!expectedTag) return send(response, 428, { error: "Reload the data before saving." });
      try {
        await writeData(data, expectedTag);
      } catch (error) {
        if (error.status === 409) {
          const current = await readData();
          return send(response, 409, { error: "The data changed in another session. The latest version has been loaded." }, { etag: etagFor(current) });
        }
        throw error;
      }
      return send(response, 200, { ok: true }, { etag: etagFor(data) });
    }
    if (request.method === "POST" && path === "/api/reset") {
      const data = createSeedData();
      await writeData(data);
      return send(response, 200, data, { etag: etagFor(data) });
    }
    return send(response, 404, { error: "Route not found." });
  } catch (error) {
    const status = error.status || (error.message === "Request body is too large." ? 413 : error instanceof SyntaxError ? 400 : 500);
    return send(response, status, { error: status === 413 ? error.message : status === 400 ? "The request body is not valid JSON." : "The request could not be processed." });
  }
});

await readData();
server.listen(port, "127.0.0.1", () => {
  console.log(`MALI backend listening on http://127.0.0.1:${port}`);
});
