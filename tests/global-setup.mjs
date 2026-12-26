import { spawn, spawnSync } from "node:child_process";

const BASE_PORT = Number(process.env.TEST_PORT ?? "3100");
// Nothing ever listens here, so database connections are refused.
const CLOSED_DATABASE_PORT = BASE_PORT + 20;

const LOCAL_DATABASE_URL = process.env.DATABASE_URL;
const CLOSED_DATABASE_URL = `postgres://nobody:not-a-real-password@127.0.0.1:${CLOSED_DATABASE_PORT}/nothing`;
const CLOSED_POSTGRES_VARIABLES = {
  POSTGRES_HOST: "127.0.0.1",
  POSTGRES_PORT: String(CLOSED_DATABASE_PORT),
  POSTGRES_USER: "nobody",
  POSTGRES_DB: "nothing",
  POSTGRES_PASSWORD: "not-a-real-password",
};

// The environment of a host where nobody configured anything database related.
// (`next start` never loads `.env.development`; only `next dev` does.)
function emptyHostEnv() {
  const env = { ...process.env };

  for (const key of Object.keys(env)) {
    if (
      key.startsWith("POSTGRES_") ||
      key.startsWith("DATABASE_URL") ||
      key === "VERCEL_ENV"
    ) {
      delete env[key];
    }
  }

  return env;
}

// One server per scenario, all started from the same build.
const scenarios = {
  // The variables are provided as real environment variables, as a host would.
  configured: { ...process.env },
  // Nobody set the database variables up.
  misconfigured: emptyHostEnv(),
  // Credentials are set, but nothing listens on the database port.
  unreachable: { ...emptyHostEnv(), ...CLOSED_POSTGRES_VARIABLES },
  // Both exist, but the split variables are wrong: only DATABASE_URL works.
  urlPreferred: {
    ...emptyHostEnv(),
    ...CLOSED_POSTGRES_VARIABLES,
    DATABASE_URL: LOCAL_DATABASE_URL,
  },
  // Vercel preview: DATABASE_URL_ACC is the only valid one.
  preview: {
    ...emptyHostEnv(),
    VERCEL_ENV: "preview",
    DATABASE_URL: CLOSED_DATABASE_URL,
    DATABASE_URL_PRD: CLOSED_DATABASE_URL,
    DATABASE_URL_ACC: LOCAL_DATABASE_URL,
  },
  // Vercel production: DATABASE_URL_PRD is the only valid one.
  production: {
    ...emptyHostEnv(),
    VERCEL_ENV: "production",
    DATABASE_URL: CLOSED_DATABASE_URL,
    DATABASE_URL_ACC: CLOSED_DATABASE_URL,
    DATABASE_URL_PRD: LOCAL_DATABASE_URL,
  },
  // Vercel production without its own URL must not fall back to the preview one.
  productionWithoutUrl: {
    ...emptyHostEnv(),
    VERCEL_ENV: "production",
    DATABASE_URL_ACC: LOCAL_DATABASE_URL,
  },
};

const servers = [];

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

  const baseUrls = {};
  let port = BASE_PORT;

  for (const [name, env] of Object.entries(scenarios)) {
    baseUrls[name] = await startServer(port++, env);
  }

  provide("baseUrls", baseUrls);
}

export async function teardown() {
  const closed = servers
    .filter((server) => server.exitCode === null)
    .map((server) => new Promise((resolve) => server.once("exit", resolve)));

  stopAll();
  await Promise.all(closed);
}
