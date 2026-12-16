import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  worker: { format: "es" },
  build: {
    outDir: mode === "e2e" ? "dist-e2e" : "dist",
    emptyOutDir: true,
    // The score check is a test page; it is never part of the published site.
    rolldownOptions: { input: mode === "e2e" ? ["index.html", "parity.html"] : ["index.html"] },
  },
  test: { environment: "jsdom", include: ["src/**/*.test.{ts,tsx}"], setupFiles: "src/test-setup.ts" },
}));
