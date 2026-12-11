# Pictodex

An open-source icon browser and search engine, built from
[`docs/requirements.md`](docs/requirements.md). Every page is pre-rendered
static HTML; all interaction runs in the browser. There is no backend.

**Live demo:** https://quick-z.github.io/pictodex/ — the complete Lucide set
with every feature (search, detail panel, bag, offline, hand-drawn search).
The full three-set build is ~2.7 GB, above the GitHub Pages 1 GB limit; the
Pages workflow publishes a Lucide-only build under `/pictodex`.

Built with Astro (static output), Preact islands, Tailwind CSS v4 and strict
TypeScript. Icon data is generated from `@iconify/json` at build time.

## Deploy

- **GitHub Pages** — `.github/workflows/pages.yml` builds with
  `SITE_URL=https://quick-z.github.io BASE_PATH=/pictodex ICON_SETS=lucide`
  and publishes `dist` via the Pages artifact flow. The demo banner is driven
  by `PUBLIC_DEMO=1`.
- **Full site** — any static host at the domain root:
  `SITE_URL=https://pictodex.dev pnpm build`. Base-path support is generic:
  `BASE_PATH=<prefix> SITE_URL=<origin>`.

## Quick start

```bash
pnpm install
pnpm data      # icon data for lucide, tabler, mdi (~1.5s)
pnpm dev       # data + astro dev → http://localhost:4321
pnpm build     # data + icons + OG images + astro build + size budgets
pnpm test      # Vitest unit tests
pnpm preview   # serve dist/
pnpm lhci      # Lighthouse CI (needs `pnpm preview` on :4321)
```

Build a subset while iterating:

```bash
ICON_SETS=lucide,tabler pnpm build
ICON_PAGE_LIMIT=200 pnpm build   # cap icon pages per set (dev / quick CI)
```

## Features

### Browsing
- Home: hero search, recent & favourite sets, collection search, category /
  style / license filters, sorting, cards with 6 previews, author and license.
- Collection page: full icon grid (virtualised over 300 items), in-set fuzzy
  search with the full query syntax, category filters with counts, variant
  filter, three densities, show-names toggle, preview colour, pagination pages
  for crawlers, cross-set suggestions when empty.
- Icon page: pre-rendered H1, inline SVG, generated description, SVG/React/Vue
  code, npm usage, license & attribution, 24 similar icons, 24 same-category
  icons, other sets with the same name, prev/next, ImageObject + Breadcrumb
  JSON-LD, OG image.
- Graph view (`view=graph`): name-similarity map with pan, zoom and hover
  enlargement.

### Search
- Global full-site search in a Web Worker (`/search`), flat or grouped by set.
- Hand-drawn shape search (`/search?draw=1`), lazy-loaded pad + cosine matching.
- Query syntax: `'exact`, `^prefix`, `suffix$`, `!exclude`, `` `a b` `` (OR),
  space = AND.
- Build-time synonym index (English + Chinese), fuzzy fallback via uFuzzy,
  highlighted matches, icon-set filters, recent-search history.
- All search/filter state lives in the URL and is shareable.

### Copy, download, bag
- 17 copy formats: SVG, SVG Symbol, Data URL, Base64, JSX, TSX, React, Vue,
  Svelte, Solid, Qwik, Astro, React Native, Iconify name, UnoCSS, Tailwind
  (Iconify plugin), unplugin-icons import.
- Customisation: colour, size, stroke width (stroke icons), flip H/V, rotate;
  naming kebab / camel / Pascal.
- Downloads: SVG, PNG 1×/2×/4×/custom (OffscreenCanvas), component file.
- Bag: Shift-click range, long-press on touch, persistent, share links
  (`/bag#...`), export as SVG zip, component zip, SVG sprite, Iconify JSON;
  clear with undo.
- Favourites (icons + sets), recently copied, JSON import/export.

### Settings, offline, PWA
- Theme light/dark/system (no flash), default format & naming, grid density,
  show names, detail-panel position, license filter, language.
- Download icon sets into the Cache API with progress and size; service worker
  serves downloaded data offline; offline banner and update prompt.
- Installable PWA: manifest, 192/512 icons, standalone display.

### SEO / developer surface
- Per-icon and per-collection static pages with metadata templates, canonical,
  hreflang (en / zh-Hans / x-default), Open Graph + Twitter cards and generated
  1200×630 OG images.
- JSON-LD: WebSite + SearchAction, Organization, CollectionPage + ItemList,
  ImageObject with license, BreadcrumbList.
- `sitemap-index.xml` + per-set sitemaps with `xhtml:link` alternates,
  `robots.txt`, `llms.txt`, `/svg/{prefix}/{name}.svg`, `/data/{prefix}.json`.
- `/icons/{prefix}/page/1` and icon aliases redirect with 301 (`_redirects`),
  cache headers in `_headers`.
- 404 page returns a real 404 status and suggests the 12 closest icons for
  `/icons/{prefix}/{name}` misses.

## Verified locally

Lighthouse (mobile, simulated slow 4G), three runs each, all four categories
**100**: `/`, `/collections`, `/en`, `/icons/lucide/a-large-small`.

| Metric | Result |
| --- | --- |
| LCP | 0.78–0.88 s |
| CLS | 0.000 |
| TBT | 0–6 ms |
| Home HTML (gzip) | 15.3 KB |
| Collection HTML (gzip) | ≤ 42.3 KB |
| Icon page HTML (gzip) | ≤ 25 KB |
| CSS (inline, gzip) | 8.0 KB |
| First-screen JS (gzip) | ≤ 17.0 KB |

`scripts/check-budgets.ts` enforces the HTML/JS/CSS/request budgets for all
33,000+ pages; `pnpm test` covers classify, license, names, i18n, SVG, all copy
formats, query syntax and bag exports.

## Data pipeline

`scripts/build-data.ts` reads `@iconify/json` and writes:

```
public/data/collections.json        summaries for every built set
public/data/manifest.json           chunks, search index, lastModified
public/data/search-index.{hash}.json names + categories + synonyms
public/data/{prefix}/meta.json      categories, license, style flags, chunks
public/data/{prefix}/names.json     name list in chunk order
public/data/{prefix}/aliases.json   alias → canonical icon (301s)
public/data/{prefix}/chunk-n.hash.json  512 icons each, including bodies
public/svg/{prefix}/{name}.svg      one standalone SVG per icon
src/generated/*.ts                  typed build-time data for Astro
```

Per-icon categories and style flags are derived at build time (Iconify's
collection JSON does not provide them). Rules live in `src/lib/classify.ts`.

## Project layout

```
scripts/build-data.ts      icon → static data (chunks, svg, search index)
scripts/build-icons.ts     PWA PNG icons (dependency-free PNG writer)
scripts/build-og.ts        collection OG images
scripts/build-sitemap.ts   sitemap index + per-set sitemaps
scripts/check-budgets.ts   gzip budgets per page family
src/styles/tokens.css      the only place raw colours/sizes/motion live
src/components/            Astro layout, header/footer, UI primitives
src/islands/               Preact islands (grid, panel, search, bag, settings)
src/lib/formats/           one module per copy-format family
src/lib/export/            zip / sprite / JSON / share links
src/lib/search/            query parser, engine, worker service
src/lib/store/             settings, bag, favourites, selection, UI signals
src/pages/**               zh at root (default), en under /en
tests/**                   Vitest unit tests
```

## Design decisions / assumptions

1. **Theme** is stored in `localStorage["pictodex:theme"]`
   (`light | dark | system`); a blocking inline script sets `data-theme` before
   first paint.
2. **Settings, bag and favourites** live in IndexedDB (`idb-keyval`);
   search history and recent sets use `localStorage`.
3. **Category taxonomy** is heuristic, deterministic and unit-tested. It powers
   filters and `/icons/{prefix}/category/{slug}` pages.
4. **Full-site search index** is a JSON payload (~280 KB gzip for the three
   built sets). The 1.5 MB target in the spec is for the full 200-set library;
   a binary encoding would be the next step at that scale.
5. **Initial grid HTML** is capped by payload bytes (40 KB of SVG bodies, max
   120 icons) so icon sets with very long paths still fit the HTML budget. The
   island loads the rest on idle.
6. **Icon pages** are generated for every icon in every built set; use
   `ICON_PAGE_LIMIT` to cap them for previews/CI. The full three-set build is
   ~33.5k HTML files / ~3 GB — deployment platforms must raise file-count or
   move HTML to object storage (documented scale risk).
7. **The detail panel** is fixed on ≥1280 px (narrowing the content column) or
   floats over content when the setting is “Floating overlay”; below 1280 px it
   is a right-hand drawer.
8. **Trailing-slash 301s, Brotli and HTTP/2** are host features; `_redirects`
   and `_headers` are provided for Cloudflare Pages / Netlify.
9. **No third-party runtime requests**: no web fonts, analytics or CDN scripts.

## P2 extras

Implemented:

- **Graph view** (`F-CL-08`): name-similarity clusters, pan, wheel zoom and
  hover enlargement, opened from the collection toolbar (`?view=graph`).
- **Hand-drawn shape search** (`F-SR-05`): build-time 8×8 contour descriptors
  for all 16,562 icons (`scripts/build-shapes.ts`, sharp), compared in the
  browser with cosine similarity. The pad is lazy-loaded only when opened
  (`/search?draw=1`).

Not implemented:

- **Icon-font export** (`F-BG-06`): needs a browser-side SVG→TTF/WOFF2
  pipeline and a sizeable new dependency. The requirements mark it as
  deferrable and ask to validate such a library's browser support and size
  before adding it.

Everything in P0 and P1 is implemented.
