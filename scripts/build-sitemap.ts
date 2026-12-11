import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

interface CollectionMeta {
  prefix: string;
  category?: string;
  total: number;
  lastModified: number;
  categories: { slug: string; count: number }[];
  chunks: { file: string; count: number }[];
}

const PAGE_SIZE = 240;

function esc(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function urlEntry(
  loc: string,
  lastmod: string | null,
  alternates: { hreflang: string; href: string }[] = [],
): string {
  const links = alternates
    .map((alt) => `    <xhtml:link rel="alternate" hreflang="${alt.hreflang}" href="${esc(alt.href)}"/>`)
    .join("\n");
  return `  <url>
    <loc>${esc(loc)}</loc>${lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ""}${links ? `\n${links}` : ""}
  </url>`;
}

function alternates(root: string, path: string): { hreflang: string; href: string }[] {
  return [
    { hreflang: "en", href: `${root}${path === "/" ? "/" : path}` },
    { hreflang: "zh-Hans", href: `${root}${path === "/" ? "/zh" : `/zh${path}`}` },
    { hreflang: "x-default", href: `${root}${path === "/" ? "/" : path}` },
  ];
}

function wrap(urls: string[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls.join("\n")}
</urlset>
`;
}

export function buildSitemaps(distDir: string, site: string, base = "/"): void {
  const dataDir = join(process.cwd(), "public", "data");
  const root = `${site}${base === "/" ? "" : base.replace(/\/$/, "")}`;
  const absolute = (path: string) => (path === "/" ? `${root}/` : `${root}${path}`);
  const collections = JSON.parse(
    readFileSync(join(dataDir, "collections.json"), "utf8"),
  ) as { collections: CollectionMeta[] };

  mkdirSync(distDir, { recursive: true });

  const limit = Number(process.env.ICON_PAGE_LIMIT ?? 0);
  const sitemaps: { file: string; lastmod: string }[] = [];

  // Static pages.
  const staticPaths = ["/", "/collections", "/about", "/licenses"];
  const collectionCategories = new Set(
    collections.collections.map((collection: CollectionMeta & { category?: string }) => collection.category).filter(Boolean) as string[],
  );
  for (const category of collectionCategories) {
    const slug = category
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    staticPaths.push(`/collections/${slug}`);
  }
  const staticUrls: string[] = [];
  for (const path of staticPaths) {
    const lastmod = new Date().toISOString().slice(0, 10);
    staticUrls.push(urlEntry(absolute(path), lastmod, alternates(root, path)));
    staticUrls.push(urlEntry(absolute(path === "/" ? "/zh" : `/zh${path}`), lastmod, alternates(root, path)));
  }
  writeFileSync(join(distDir, "sitemap-pages.xml"), wrap(staticUrls));
  sitemaps.push({ file: "sitemap-pages.xml", lastmod: new Date().toISOString().slice(0, 10) });

  for (const collection of collections.collections) {
    const meta = JSON.parse(
      readFileSync(join(dataDir, collection.prefix, "meta.json"), "utf8"),
    ) as CollectionMeta;
    const names = JSON.parse(
      readFileSync(join(dataDir, collection.prefix, "names.json"), "utf8"),
    ) as string[];
    const icons = limit > 0 ? names.slice(0, limit) : names;
    const lastmod = meta.lastModified
      ? new Date(meta.lastModified * 1000).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);

    const urls: string[] = [];
    const base = `/icons/${collection.prefix}`;
    urls.push(urlEntry(absolute(base), lastmod, alternates(root, base)));
    urls.push(urlEntry(absolute(`/zh${base}`), lastmod, alternates(root, base)));

    const pages = Math.ceil(icons.length / PAGE_SIZE);
    for (let page = 2; page <= pages; page++) {
      const path = `${base}/page/${page}`;
      urls.push(urlEntry(absolute(path), lastmod, alternates(root, path)));
      urls.push(urlEntry(absolute(`/zh${path}`), lastmod, alternates(root, path)));
    }

    for (const category of meta.categories) {
      const path = `${base}/category/${category.slug}`;
      urls.push(urlEntry(absolute(path), lastmod, alternates(root, path)));
      urls.push(urlEntry(absolute(`/zh${path}`), lastmod, alternates(root, path)));
    }

    for (const name of icons) {
      const path = `${base}/${name}`;
      urls.push(urlEntry(absolute(path), lastmod, alternates(root, path)));
      urls.push(urlEntry(absolute(`/zh${path}`), lastmod, alternates(root, path)));
    }

    const file = `sitemap-${collection.prefix}.xml`;
    writeFileSync(join(distDir, file), wrap(urls));
    sitemaps.push({ file, lastmod });
  }

  const index = `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemaps
  .map(
    (entry) => `  <sitemap>
    <loc>${root}/${entry.file}</loc>
    <lastmod>${entry.lastmod}</lastmod>
  </sitemap>`,
  )
  .join("\n")}
</sitemapindex>
`;
  writeFileSync(join(distDir, "sitemap-index.xml"), index);

  writeFileSync(
    join(distDir, "robots.txt"),
    `User-agent: *\nAllow: /\nDisallow: ${base === "/" ? "" : base}/search\nDisallow: ${base === "/" ? "" : base}/bag\nDisallow: ${base === "/" ? "" : base}/favorites\nDisallow: ${base === "/" ? "" : base}/settings\nDisallow: ${base === "/" ? "" : base}/design\nDisallow: ${base === "/" ? "" : base}/zh/search\nDisallow: ${base === "/" ? "" : base}/zh/bag\nDisallow: ${base === "/" ? "" : base}/zh/favorites\nDisallow: ${base === "/" ? "" : base}/zh/settings\nDisallow: ${base === "/" ? "" : base}/zh/design\n\nSitemap: ${root}/sitemap-index.xml\n`,
  );
}
