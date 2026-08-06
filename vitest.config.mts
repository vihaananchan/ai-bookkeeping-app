import { defineConfig } from "vitest/config";
import { existsSync } from "node:fs";
import path from "node:path";

// Tests that talk to the dev Supabase project read their keys from .env.local.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname) } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    testTimeout: 30_000,
  },
});
