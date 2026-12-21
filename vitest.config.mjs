import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.js"],
    globalSetup: ["./tests/global-setup.mjs"],
    // `next build` runs in the global setup, so allow plenty of time.
    hookTimeout: 300_000,
    testTimeout: 30_000,
  },
});
