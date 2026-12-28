import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
// the same "@/" alias as tsconfig.json, so modules that use it can be tested
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: { include: ["src/**/*.test.ts"] },
});
