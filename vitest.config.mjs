import { defineConfig } from "vitest/config";

// Shared local credentials (also used by compose.yaml). Variables that are
// already set in the environment take precedence.
process.loadEnvFile(".env.development");

export default defineConfig({
  test: {
    include: ["tests/**/*.test.js"],
    globalSetup: ["./tests/global-setup.mjs"],
    // `next build` runs in the global setup, so allow plenty of time.
    hookTimeout: 300_000,
    testTimeout: 30_000,
  },
});
