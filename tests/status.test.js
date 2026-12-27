import pg from "pg";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";

const baseUrls = inject("baseUrls");
const baseUrl = baseUrls.configured;
const ERROR_MESSAGE = "503: Could not read the database status.";

describe("GET /api/v1/status", () => {
  // Direct connection used to cross-check what the API reports.
  let db;

  beforeAll(async () => {
    db = new pg.Client({
      host: process.env.POSTGRES_HOST,
      port: Number(process.env.POSTGRES_PORT),
      user: process.env.POSTGRES_USER,
      database: process.env.POSTGRES_DB,
      password: process.env.POSTGRES_PASSWORD,
    });
    await db.connect();
  });

  afterAll(async () => {
    await db.end();
  });

  it("reaches the database properly", async () => {
    const response = await fetch(`${baseUrl}/api/v1/status`);
    const body = await response.json();

    // Show the route's own error in the failure message.
    expect(
      response.status,
      `status route answered: ${JSON.stringify(body)}`,
    ).toBe(200);
    expect(body.error).toBeUndefined();
    expect(body.dependencies.database.version).toMatch(/^19\./);
  });

  it("returns 200 with the current time and the database status", async () => {
    const before = Date.now();
    const response = await fetch(`${baseUrl}/api/v1/status`);
    const after = Date.now();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toMatch(/application\/json/);

    const updatedAt = new Date(body.updated_at);
    expect(updatedAt.toISOString()).toBe(body.updated_at);
    expect(updatedAt.getTime()).toBeGreaterThanOrEqual(before);
    expect(updatedAt.getTime()).toBeLessThanOrEqual(after);

    const database = body.dependencies.database;
    const { rows: version } = await db.query("SHOW server_version;");
    const { rows: max } = await db.query("SHOW max_connections;");

    expect(database.version).toBe(version[0].server_version);
    expect(database.version).toMatch(/^19\./);
    expect(database.max_connections).toBe(Number(max[0].max_connections));
    expect(database.opened_connections).toBeGreaterThanOrEqual(1);
    expect(database.opened_connections).toBeLessThanOrEqual(
      database.max_connections,
    );
  });

  it("counts open connections for real", async () => {
    const read = async () =>
      (await (await fetch(`${baseUrl}/api/v1/status`)).json()).dependencies
        .database.opened_connections;

    const baseline = await read();

    // Open two extra connections and check that the API notices them.
    const extra = [
      new pg.Client(db.connectionParameters),
      new pg.Client(db.connectionParameters),
    ];
    await Promise.all(extra.map((client) => client.connect()));

    try {
      expect(await read()).toBe(baseline + 2);
    } finally {
      await Promise.all(extra.map((client) => client.end()));
    }
  });

  it("returns the date and time freshly on every request", async () => {
    const first = await (await fetch(`${baseUrl}/api/v1/status`)).json();
    await new Promise((resolve) => setTimeout(resolve, 20));
    const second = await (await fetch(`${baseUrl}/api/v1/status`)).json();

    expect(second.updated_at).not.toBe(first.updated_at);
  });
});

describe("GET /api/v1/status without database configuration", () => {
  // Server started like a deployed host where the variables were never set.
  it("answers 503 with only the generic error message", async () => {
    const response = await fetch(`${baseUrls.misconfigured}/api/v1/status`);
    const body = await response.json();

    expect(response.status).toBe(503);
    // Only the error message, and nothing about variables or error codes.
    expect(body).toEqual({ error: ERROR_MESSAGE });
    expect(JSON.stringify(body)).not.toMatch(/POSTGRES|DATABASE_URL|code/);
  });
});

describe("GET /api/v1/status with an unreachable database", () => {
  // Credentials are set, but nothing is listening on the database port.
  it("answers 503 with only the generic error message", async () => {
    const response = await fetch(`${baseUrls.unreachable}/api/v1/status`);
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toEqual({ error: ERROR_MESSAGE });
    expect(JSON.stringify(body)).not.toMatch(/ECONNREFUSED|127\.0\.0\.1/);
    expect(JSON.stringify(body)).not.toContain("not-a-real-password");
  });
});

describe("GET /api/v1/status with DATABASE_URL and split credentials", () => {
  // The POSTGRES_* variables point to a closed port; only DATABASE_URL works.
  it("prefers DATABASE_URL over the individual variables", async () => {
    const response = await fetch(`${baseUrls.urlPreferred}/api/v1/status`);
    const body = await response.json();

    expect(body.error).toBeUndefined();
    expect(response.status).toBe(200);
    expect(body.dependencies.database.version).toMatch(/^19\./);
  });
});

describe("GET /api/v1/status on Vercel environments", () => {
  async function getStatus(baseUrl) {
    const response = await fetch(`${baseUrl}/api/v1/status`);

    return { response, body: await response.json() };
  }

  it("uses DATABASE_URL_ACC in preview, ignoring the other URLs", async () => {
    const { response, body } = await getStatus(baseUrls.preview);

    expect(body.error).toBeUndefined();
    expect(response.status).toBe(200);
    expect(body.dependencies.database.version).toMatch(/^19\./);
  });

  it("uses DATABASE_URL_PRD in production, ignoring the other URLs", async () => {
    const { response, body } = await getStatus(baseUrls.production);

    expect(body.error).toBeUndefined();
    expect(response.status).toBe(200);
    expect(body.dependencies.database.version).toMatch(/^19\./);
  });

  it("does not fall back to the preview database in production", async () => {
    const { response, body } = await getStatus(baseUrls.productionWithoutUrl);

    expect(response.status).toBe(503);
    expect(body).toEqual({ error: ERROR_MESSAGE });
  });
});
