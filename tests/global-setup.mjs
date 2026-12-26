import { spawn, spawnSync } from "node:child_process";

const PORT = Number(process.env.TEST_PORT ?? "3100");
const MISCONFIGURED_PORT = PORT + 1;
const UNREACHABLE_PORT = PORT + 2;
// Nothing ever listens here, so database connections are refused.
const CLOSED_DATABASE_PORT = PORT + 3;
const URL_PREFERRED_PORT = PORT + 4;

const servers = [];

// `next start` never loads `.env.development` (only `next dev` does), so a
// deployed host must provide the database variables itself. The "configured"
// server gets them as real environment variables, as a host would.
function configuredEnv() {
  return { ...process.env };
}

// A host where nobody set the database variables up.
function misconfiguredEnv() {
  const env = { ...process.env };

  for (const key of Object.keys(env)) {
    if (key.startsWith("POSTGRES_") || key === "DATABASE_URL") {
      delete env[key];
    }
  }

  return env;
}

// A host where the variables are set, but the database can't be reached.
function unreachableDatabaseEnv() {
  // `DATABASE_URL` would take precedence over the POSTGRES_* variables.
  const { DATABASE_URL: _ignored, ...env } = process.env;

  return {
    ...env,
    POSTGRES_HOST: "127.0.0.1",
    POSTGRES_PORT: String(CLOSED_DATABASE_PORT),
    POSTGRES_USER: "nobody",
    POSTGRES_DB: "nothing",
    POSTGRES_PASSWORD: "not-a-real-password",
  };
}

// Both settings exist, but the individual variables are wrong: the server only
// works if `DATABASE_URL` is the one being used.
function databaseUrlPreferredEnv() {
  return {
    ...process.env, // includes the valid DATABASE_URL
    POSTGRES_HOST: "127.0.0.1",
    POSTGRES_PORT: String(CLOSED_DATABASE_PORT),
    POSTGRES_USER: "nobody",
    POSTGRES_DB: "nothing",
    POSTGRES_PASSWORD: "not-a-real-password",
  };
}

async function startServer(port, env) {
  const baseUrl = `http://127.0.0.1:${port}`;
  const server = spawn(
    "npx",
    ["next", "start", "-H", "127.0.0.1", "-p", String(port)],
    { stdio: "inherit", detached: true, env },
  );
  servers.push(server);

  const deadline = Date.now() + 60_000;

  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`next start exited early (code ${server.exitCode})`);
    }

    try {
      await fetch(baseUrl, { signal: AbortSignal.timeout(2000) });
      return baseUrl;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }

  throw new Error(`Server did not become ready at ${baseUrl}`);
}

function stopServer(server) {
  if (server.exitCode !== null) return;

  try {
    // Kill the whole process group (npx/next spawn child processes).
    process.kill(-server.pid, "SIGTERM");
  } catch {
    server.kill("SIGTERM");
  }
}

function stopAll() {
  servers.forEach(stopServer);
}

export async function setup({ provide }) {
  const build = spawnSync("npm", ["run", "build"], { stdio: "inherit" });
  if (build.status !== 0) {
    throw new Error("`npm run build` failed");
  }

  // Make sure the servers die even if the run is interrupted.
  process.once("exit", stopAll);

  provide("baseUrl", await startServer(PORT, configuredEnv()));
  provide(
    "misconfiguredBaseUrl",
    await startServer(MISCONFIGURED_PORT, misconfiguredEnv()),
  );
  provide(
    "unreachableBaseUrl",
    await startServer(UNREACHABLE_PORT, unreachableDatabaseEnv()),
  );
  provide(
    "urlPreferredBaseUrl",
    await startServer(URL_PREFERRED_PORT, databaseUrlPreferredEnv()),
  );
}

export async function teardown() {
  const closed = servers
    .filter((server) => server.exitCode === null)
    .map((server) => new Promise((resolve) => server.once("exit", resolve)));

  stopAll();
  await Promise.all(closed);
}
