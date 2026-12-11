// @ts-check
import { defineConfig } from "astro/config";
import preact from "@astrojs/preact";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { buildSitemaps } from "./scripts/build-sitemap.ts";

const SITE = process.env.SITE_URL || "https://pictodex.dev";
const BASE = process.env.BASE_PATH || "/";

/**
 * Static-first build. No adapter, no server runtime.
 * `inlineStylesheets: 'always'` keeps CSS inside the HTML document so the
 * first paint never waits on a stylesheet request (see docs/requirements.md,
 * “加载策略” #4 / budgets).
 */
export default defineConfig({
  site: SITE,
  base: BASE,
  output: "static",
  trailingSlash: "never",
  build: {
    format: "directory",
    inlineStylesheets: "always",
  },
  integrations: [
    preact(),
    {
      name: "pictodex-sitemap",
      hooks: {
        "astro:build:done": ({ dir }) => {
          buildSitemaps(fileURLToPath(dir), SITE, BASE);
        },
      },
    },
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
