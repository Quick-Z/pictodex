/**
 * check-budgets.ts — hard size budgets from docs › 性能要求.
 *
 * Reads the built dist/ folder, measures each page family and fails CI when a
 * budget is exceeded. Lighthouse metrics (LCP/INP/CLS/TBT) are asserted by the
 * separate lighthouse CI job; this script guards everything that can be
 * measured deterministically at build time.
 */
import { gzipSync } from "node:zlib";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const DIST = join(ROOT, "dist");

type PageKind = "home" | "collection" | "icon" | "other";

interface Budget {
  html: number;
  js: number;
  css: number;
  requests: number;
}

const BUDGETS: Record<Exclude<PageKind, "other">, Budget> = {
  home: { html: 40 * 1024, js: 25 * 1024, css: 12 * 1024, requests: 5 },
  collection: { html: 60 * 1024, js: 45 * 1024, css: 12 * 1024, requests: 6 },
  icon: { html: 25 * 1024, js: 20 * 1024, css: 12 * 1024, requests: 4 },
};

const gzip = (value: string | Buffer): number => gzipSync(value).length;

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "_astro") return [];
      return walk(full);
    }
    return extname(entry.name) === ".html" ? [full] : [];
  });
}

function classify(file: string): PageKind {
  const path = relative(DIST, file).replace(/\\/g, "/");
  if (path === "index.html" || path === "en/index.html") return "home";
  if (/^(en\/)?icons\/[^/]+\/(?!page\/|category\/)[^/]+\/index\.html$/.test(path)) return "icon";
  if (/^(en\/)?(icons|collections|search|bag|favorites|settings|about|licenses)/.test(path)) {
    return "collection";
  }
  return "other";
}

interface Measurement {
  page: string;
  kind: PageKind;
  html: number;
  css: number;
  js: number;
  requests: number;
  failures: string[];
}

function measure(file: string): Measurement {
  const html = readFileSync(file, "utf8");
  const kind = classify(file);
  const page = relative(DIST, file);

  const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)]
    .map((m) => m[1] ?? "")
    .join("");
  const scriptTags = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
  const inlineJs = scriptTags
    .filter((m) => !/\bsrc=/.test(m[1] ?? ""))
    .map((m) => m[2] ?? "")
    .join("\n");
  const referencedJs = [
    ...new Set(
      [...html.matchAll(/\/_astro\/[A-Za-z0-9._-]+\.js/g)].map((m) => m[0]),
    ),
  ];
  const scripts = [
    ...new Set(
      [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1] ?? ""),
    ),
  ];
  const preloads = [
    ...new Set(
      [
        ...html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g),
        ...html.matchAll(/<link[^>]+href="([^"]+)"[^>]+rel="modulepreload"/g),
      ].map((m) => m[1] ?? ""),
    ),
  ];
  const stylesheets = [
    ...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g),
  ].map((m) => m[1] ?? "");

  const assetBytes = (urls: string[]): number => {
    let total = 0;
    for (const url of urls) {
      if (!url.startsWith("/")) continue;
      const asset = join(DIST, url.replace(/^\//, ""));
      try {
        total += gzip(readFileSync(asset));
      } catch {
        /* ignore missing */
      }
    }
    return total;
  };

  const measurement: Measurement = {
    page,
    kind,
    html: gzip(html),
    css: gzip(styles),
    js: assetBytes([...referencedJs, ...scripts]) + (inlineJs ? gzip(inlineJs) : 0),
    // First-screen requests only: inline island boot scripts are part of the
    // HTML, and hashed chunks are imported lazily by the islands.
    requests: new Set([...scripts, ...preloads, ...stylesheets]).size,
    failures: [],
  };

  if (kind !== "other") {
    const budget = BUDGETS[kind];
    const limit = (label: string, actual: number, max: number) => {
      if (actual > max) {
        measurement.failures.push(
          `${label} ${(actual / 1024).toFixed(1)}KB > ${(max / 1024).toFixed(0)}KB`,
        );
      }
    };
    limit("HTML", measurement.html, budget.html);
    limit("JS", measurement.js, budget.js);
    limit("CSS", measurement.css, budget.css);
    limit("requests", measurement.requests, budget.requests);
  }

  if (stylesheets.length > 0) {
    measurement.failures.push(
      `external stylesheet: ${stylesheets.join(", ")} (CSS must be inlined)`,
    );
  }

  return measurement;
}

if (!statSync(DIST).isDirectory()) {
  console.error("dist/ not found — run `astro build` first.");
  process.exit(1);
}

const measurements = walk(DIST).sort().map(measure);
const failed = measurements.filter((m) => m.failures.length > 0);

const KB = (n: number) => `${(n / 1024).toFixed(1)}KB`.padStart(8);
console.log("page".padEnd(44), "kind".padEnd(11), "HTML".padStart(8), "CSS".padStart(8), "JS".padStart(8), "req");
console.log("-".repeat(100));
for (const m of measurements) {
  console.log(
    m.page.padEnd(44),
    m.kind.padEnd(11),
    KB(m.html),
    KB(m.css),
    KB(m.js),
    String(m.requests).padStart(3),
    m.failures.length ? "  ✗" : "",
  );
}

if (failed.length > 0) {
  console.error("\nBudget failures:");
  for (const m of failed) {
    for (const failure of m.failures) console.error(`  ✗ ${m.page}: ${failure}`);
  }
  process.exit(1);
}

console.log(
  `\nAll ${measurements.length} pages within budget (${measurements.filter((m) => m.kind !== "other").length} measured, ${
    measurements.filter((m) => m.kind === "other").length
  } informational).`,
);
