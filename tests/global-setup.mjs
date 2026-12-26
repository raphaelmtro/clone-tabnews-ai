import { spawn, spawnSync } from "node:child_process";

const PORT = process.env.TEST_PORT ?? "3100";
const BASE_URL = `http://127.0.0.1:${PORT}`;

let server;

// In production `next start` never loads `.env.development`, and the host has
// no database variables configured. Reproduce that by not handing the
// database credentials to the server (the tests still use them directly).
function productionEnv() {
  const env = { ...process.env };

  for (const key of Object.keys(env)) {
    if (key.startsWith("POSTGRES_") || key === "DATABASE_URL") {
      delete env[key];
    }
  }

  return env;
}

async function waitForServer(timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`next start exited early (code ${server.exitCode})`);
    }

    try {
      await fetch(BASE_URL, { signal: AbortSignal.timeout(2000) });
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }

  throw new Error(`Server did not become ready at ${BASE_URL}`);
}

function stopServer() {
  if (!server || server.exitCode !== null) return;

  try {
    // Kill the whole process group (npx/next spawn child processes).
    process.kill(-server.pid, "SIGTERM");
  } catch {
    server.kill("SIGTERM");
  }
}

export async function setup({ provide }) {
  const build = spawnSync("npm", ["run", "build"], { stdio: "inherit" });
  if (build.status !== 0) {
    throw new Error("`npm run build` failed");
  }

  server = spawn("npx", ["next", "start", "-H", "127.0.0.1", "-p", PORT], {
    stdio: "inherit",
    detached: true,
    env: productionEnv(),
  });

  // Make sure the server dies even if the run is interrupted.
  process.once("exit", stopServer);

  await waitForServer();
  provide("baseUrl", BASE_URL);
}

export async function teardown() {
  if (!server || server.exitCode !== null) return;

  const closed = new Promise((resolve) => server.once("exit", resolve));
  stopServer();
  await closed;
}
