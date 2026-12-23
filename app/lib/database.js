import { Client } from "pg";

/**
 * Runs `callback` with a connected client on a short-lived connection and
 * always closes the connection afterwards.
 */
export async function withClient(callback) {
  const client = new Client({
    host: process.env.POSTGRES_HOST,
    port: Number(process.env.POSTGRES_PORT),
    user: process.env.POSTGRES_USER,
    database: process.env.POSTGRES_DB,
    password: process.env.POSTGRES_PASSWORD,
    connectionTimeoutMillis: 5000,
  });

  await client.connect();

  try {
    return await callback(client);
  } finally {
    await client.end();
  }
}
