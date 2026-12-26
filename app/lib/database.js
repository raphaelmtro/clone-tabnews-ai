import { Client } from "pg";

const REQUIRED_VARIABLES = [
  "POSTGRES_HOST",
  "POSTGRES_PORT",
  "POSTGRES_USER",
  "POSTGRES_DB",
  "POSTGRES_PASSWORD",
];

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "::1"];

/**
 * Reads the connection settings from the environment: either `DATABASE_URL`
 * or the individual `POSTGRES_*` variables. `.env.development` is only loaded
 * by `next dev`, so deployed environments must define these variables
 * themselves.
 */
function getConnectionConfig() {
  const config = { connectionTimeoutMillis: 5000 };
  let host;
  let sslDisabled = false;

  // `DATABASE_URL` (the format hosted providers such as Neon hand out) is
  // preferred over the individual variables whenever it exists.
  if (process.env.DATABASE_URL) {
    const url = new URL(process.env.DATABASE_URL);

    config.connectionString = process.env.DATABASE_URL;
    host = url.hostname;
    sslDisabled = url.searchParams.get("sslmode") === "disable";
  } else {
    const missing = REQUIRED_VARIABLES.filter((name) => !process.env[name]);

    if (missing.length > 0) {
      // Names go to the server logs only, never to the HTTP response.
      console.error(
        `Database is not configured. Missing environment variables: ${missing.join(", ")} (or set DATABASE_URL).`,
      );
      throw new Error("Database is not configured.");
    }

    host = process.env.POSTGRES_HOST;
    config.host = host;
    config.port = Number(process.env.POSTGRES_PORT);
    config.user = process.env.POSTGRES_USER;
    config.database = process.env.POSTGRES_DB;
    config.password = process.env.POSTGRES_PASSWORD;
  }

  // Hosted databases (Neon, ...) require TLS, in any environment. The local
  // Docker one does not support it. A `sslmode` in the URL takes precedence
  // over this default, and `sslmode=disable` opts out.
  if (!sslDisabled && !LOCAL_HOSTS.includes(host)) {
    config.ssl = true;
  }

  return config;
}

/**
 * Runs `callback` with a connected client on a short-lived connection and
 * always closes the connection afterwards.
 */
export async function withClient(callback) {
  const client = new Client(getConnectionConfig());

  await client.connect();

  try {
    return await callback(client);
  } finally {
    await client.end();
  }
}
