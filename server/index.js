import { createServer } from "node:http";
import { readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createSeedData } from "../src/data.js";

const here = dirname(fileURLToPath(import.meta.url));
const dataPath = join(here, "data.json");
const port = Number(process.env.API_PORT || 3001);
const requiredCollections = ["shops", "products", "inventory", "reservations", "issues"];
let writeQueue = Promise.resolve();

function isValidData(value) {
  return value && typeof value === "object" &&
    requiredCollections.every((key) => Array.isArray(value[key]));
}

async function readData() {
  try {
    const parsed = JSON.parse(await readFile(dataPath, "utf8"));
    if (isValidData(parsed)) return parsed;
  } catch (error) {
    if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
  }
  const seed = createSeedData();
  await writeData(seed);
  return seed;
}

function writeData(data) {
  const operation = writeQueue.then(async () => {
    const temporaryPath = `${dataPath}.tmp`;
    await writeFile(temporaryPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
    await rename(temporaryPath, dataPath);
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

function send(response, status, value) {
  response.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(value));
}

const server = createServer(async (request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  try {
    if (request.method === "GET" && path === "/api/health") {
      return send(response, 200, { ok: true });
    }
    if (request.method === "GET" && path === "/api/data") {
      return send(response, 200, await readData());
    }
    if (request.method === "PUT" && path === "/api/data") {
      const data = await readBody(request);
      if (!isValidData(data)) {
        return send(response, 400, { error: "Expected shops, products, inventory, reservations and issues arrays." });
      }
      await writeData(data);
      return send(response, 200, { ok: true });
    }
    if (request.method === "POST" && path === "/api/reset") {
      const data = createSeedData();
      await writeData(data);
      return send(response, 200, data);
    }
    return send(response, 404, { error: "Route not found." });
  } catch (error) {
    const status = error.message === "Request body is too large." ? 413 : 400;
    return send(response, status, { error: status === 413 ? error.message : "The request could not be processed." });
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`MALI backend listening on http://127.0.0.1:${port}`);
});
