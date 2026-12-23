import { existsSync, readFileSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const version = new URL("public/vendor/version.txt", import.meta.url); // from prepare-assets.mjs

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],
  define: {
    __VENDOR__: JSON.stringify(existsSync(version) ? readFileSync(version, "utf8") : "none"),
    // Signing in needs a server that doesn't exist yet, so the published site doesn't offer it.
    __ACCOUNTS__: JSON.stringify(mode !== "production"),
  },
  worker: { format: "es" },
  build: {
    outDir: mode === "e2e" ? "dist-e2e" : "dist",
    emptyOutDir: true,
    // The score check is a test page; it is never part of the published site.
    rolldownOptions: { input: mode === "e2e" ? ["index.html", "parity.html"] : ["index.html"] },
  },
  test: { environment: "jsdom", include: ["src/**/*.test.{ts,tsx}"], setupFiles: "src/test-setup.ts", testTimeout: 20_000 },
}));
