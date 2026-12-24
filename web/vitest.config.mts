import path from "node:path";
import { defineConfig } from "vitest/config";

// Unit tests for pure logic in lib/. Browser flows live in e2e/ (Playwright).
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname) } },
  test: { include: ["lib/**/*.test.ts"] },
});
