/**
 * Lighthouse CI — docs › 性能要求.
 * Budgets for HTML/JS/CSS are enforced by scripts/check-budgets.ts; this config
 * enforces the four Lighthouse category scores on representative pages.
 */
module.exports = {
  ci: {
    collect: {
      // Start `astro preview` (or the dev server) on 4321 before running.
      url: [
        "http://localhost:4321/",
        "http://localhost:4321/collections",
        "http://localhost:4321/zh",
        "http://localhost:4321/icons/lucide/a-large-small",
      ],
      numberOfRuns: 3,
      settings: {
        // Mobile, simulated slow 4G — the profile the requirements target.
        chromeFlags: "--headless=new --no-sandbox",
      },
    },
    assert: {
      assertions: {
        "categories:performance": ["error", { minScore: 1 }],
        "categories:accessibility": ["error", { minScore: 1 }],
        "categories:best-practices": ["error", { minScore: 1 }],
        "categories:seo": ["error", { minScore: 1 }],
        "largest-contentful-paint": ["error", { maxNumericValue: 1500 }],
        "cumulative-layout-shift": ["error", { maxNumericValue: 0.02 }],
        "total-blocking-time": ["error", { maxNumericValue: 100 }],
      },
    },
    upload: {
      target: "filesystem",
      outputDir: ".lighthouseci",
    },
  },
};
