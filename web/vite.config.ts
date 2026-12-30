import { existsSync, readFileSync } from "node:fs";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const version = new URL("public/vendor/version.txt", import.meta.url); // from prepare-assets.mjs
const sizes = new URL("public/vendor/sizes.json", import.meta.url);

/** `npm run dev` gets an accounts server of its own, with invented people instead of Google and GitHub. */
const accountsHere: Plugin = {
  name: "accounts-here",
  apply: "serve",
  async configureServer(server) {
    if (process.env.VITEST) return;
    const { handle, standIn } = await import("./scripts/stand-in.mjs");
    let ready: Promise<unknown> | undefined;
    server.middlewares.use((request, response, next) => {
      const site = `http://${request.headers.host}`;
      ready ??= /^\/(api|stand-in)\//.test(request.url!) ? standIn(site) : undefined;
      if (!ready) return next();
      ready.then((here) => handle(here, site, request, response)).then((done) => done || next(), next);
    });
  },
};

export default defineConfig(({ mode }) => ({
  plugins: [react(), accountsHere],
  define: {
    __VENDOR__: JSON.stringify(existsSync(version) ? readFileSync(version, "utf8") : "none"),
    __SIZES__: existsSync(sizes) ? readFileSync(sizes, "utf8") : "{}",
    // Whether people can sign up and log in. "false" hides it everywhere: the tools never need it.
    __ACCOUNTS__: "true",
    // Clearer wording by an AI, which costs money: only where the key for it exists, and in tests with a pretend one.
    __WORDING__: String(mode !== "production" || !!process.env.AI_GATEWAY_API_KEY),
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
