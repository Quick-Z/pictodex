/**
 * build-data.ts — the core of the static pipeline (docs › 技术方案 › 数据管线).
 *
 *   @iconify/json  →  public/data/**   (runtime JSON, hashed chunks)
 *                  →  public/svg/**    (one file per icon)
 *                  →  src/generated/** (typed build-time data for Astro)
 *
 * Run through `pnpm data`; astro build consumes the generated files.
 */
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { analyzeStyles, categorize } from "../src/lib/classify";
import { splitName } from "../src/lib/names";
import type {
  CategorySummary,
  ChunkIcon,
  ChunkRef,
  CollectionMeta,
  CollectionSummary,
  IconChunk,
  StyleFlag,
} from "../src/lib/types";

const require = createRequire(import.meta.url);
const ROOT = resolve(import.meta.dirname, "..");
const DATA_OUT = join(ROOT, "public", "data");
const SVG_OUT = join(ROOT, "public", "svg");
const GENERATED = join(ROOT, "src", "generated");
const CHUNK_SIZE = 512;

interface SynonymFile {
  groups: { en: string[]; zh: string[] }[];
}

const synonyms: SynonymFile = require(resolve(ROOT, "data/synonyms.json"));
const synonymMap = new Map<string, Set<string>>();
for (const group of synonyms.groups) {
  const extras = new Set<string>();
  for (const term of group.en) extras.add(term.toLowerCase());
  for (const term of group.zh) extras.add(term);
  for (const term of group.en) {
    const key = term.toLowerCase();
    const bucket = synonymMap.get(key) ?? new Set<string>();
    extras.forEach((extra) => bucket.add(extra));
    synonymMap.set(key, bucket);
  }
}

function synonymExtras(words: string[]): string[] {
  const extras = new Set<string>();
  for (const word of words) {
    for (const candidate of [word, word.replace(/s$/, "")]) {
      const bucket = synonymMap.get(candidate);
      if (bucket) bucket.forEach((extra) => extras.add(extra));
    }
  }
  return [...extras];
}

interface RawCollection {
  prefix: string;
  info?: Record<string, unknown>;
  lastModified?: number;
  icons: Record<string, RawIcon>;
  aliases?: Record<string, { parent: string }>;
  width?: number;
  height?: number;
}

interface RawIcon {
  body: string;
  width?: number;
  height?: number;
  hidden?: boolean;
  left?: number;
  top?: number;
  rotate?: number;
  hFlip?: boolean;
  vFlip?: boolean;
}

interface RawCollections {
  [prefix: string]: {
    name?: string;
    total?: number;
    author?: { name?: string; url?: string };
    license?: { title?: string; spdx?: string; url?: string };
    samples?: string[];
    height?: number;
    category?: string;
    tags?: string[];
    palette?: boolean;
    hidden?: boolean;
  };
}

const started = performance.now();
const selected = (process.env.ICON_SETS ?? "lucide,tabler,mdi")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const collectionsJson: RawCollections = require("@iconify/json/collections.json");

// ── helpers ────────────────────────────────────────────────────────────────

const hash = (value: string): string =>
  createHash("sha1").update(value).digest("hex").slice(0, 8);

function writeJson(file: string, value: unknown, pretty = false): void {
  const body = JSON.stringify(value, null, pretty ? 2 : undefined);
  writeFileSync(file, body);
}

const ordered = (flags: StyleFlag[]): StyleFlag[] => {
  const order: StyleFlag[] = [
    "stroke",
    "fill",
    "duotone",
    "colorful",
    "pixel",
    "animated",
  ];
  return order.filter((f) => flags.includes(f));
};

// ── per-collection build ───────────────────────────────────────────────────

interface BuiltCollection {
  summary: CollectionSummary;
  meta: CollectionMeta;
  samples: { name: string; body: string }[];
  search: { name: string; text: string }[];
}

function buildCollection(prefix: string): BuiltCollection {
  const file = resolve(ROOT, "node_modules/@iconify/json/json", `${prefix}.json`);
  if (!existsSync(file)) throw new Error(`Unknown icon set: ${prefix}`);
  const raw = require(file) as RawCollection;
  const info = collectionsJson[prefix] ?? {};

  const defaultWidth = raw.width ?? 24;
  const defaultHeight = raw.height ?? 24;
  const collectionCategory = String(info.category ?? "");
  const tags = Array.isArray(info.tags) ? info.tags.map(String) : [];

  // Expand aliases to their canonical parent, drop broken chains.
  const aliases: Record<string, string> = {};
  for (const [alias, def] of Object.entries(raw.aliases ?? {})) {
    let parent = def.parent;
    let guard = 0;
    while (raw.aliases?.[parent] && guard < 10) {
      parent = raw.aliases[parent]!.parent;
      guard++;
    }
    if (raw.icons[parent] && !raw.icons[parent]!.hidden) aliases[alias] = parent;
  }

  const canonical = Object.entries(raw.icons).filter(
    ([, icon]) => !icon.hidden,
  );

  const categoryCounts = new Map<string, number>();
  const styleUnion = new Set<StyleFlag>();
  const iconRecords: { name: string; icon: RawIcon; categories: string[] }[] =
    [];
  const searchExtras = new Map<string, Set<string>>();

  for (const [name, icon] of canonical) {
    const styles = analyzeStyles(icon.body, tags, Boolean(info.palette));
    styles.forEach((s) => styleUnion.add(s));
    const categories = categorize(name, {
      collectionCategory,
      palette: Boolean(info.palette),
    });
    for (const cat of categories) {
      categoryCounts.set(cat, (categoryCounts.get(cat) ?? 0) + 1);
    }
    iconRecords.push({ name, icon, categories });
    const extras = new Set<string>([
      ...categories,
      ...synonymExtras(splitName(name)),
      ...(collectionCategory ? [collectionCategory.toLowerCase()] : []),
      ...(info.name ? [String(info.name).toLowerCase()] : []),
    ]);
    searchExtras.set(name, extras);
  }

  const categories: CategorySummary[] = [...categoryCounts.entries()]
    .map(([slug, count]) => ({ slug, count }))
    .sort((a, b) => b.count - a.count || a.slug.localeCompare(b.slug));

  // Group into chunks of 512 and write hashed files.
  const metaDir = join(DATA_OUT, prefix);
  mkdirSync(metaDir, { recursive: true });
  for (const entry of readdirSync(metaDir)) {
    if (entry.startsWith("chunk-")) rmSync(join(metaDir, entry));
  }

  const chunks: ChunkRef[] = [];
  for (let offset = 0; offset < iconRecords.length; offset += CHUNK_SIZE) {
    const slice = iconRecords.slice(offset, offset + CHUNK_SIZE);
    const payload: IconChunk = {
      prefix,
      defaultWidth,
      defaultHeight,
      icons: slice.map<ChunkIcon>(({ name, icon, categories: cats }) => ({
        name,
        body: icon.body,
        width: icon.width ?? defaultWidth,
        height: icon.height ?? defaultHeight,
        categories: cats,
      })),
    };
    const json = JSON.stringify(payload);
    const fileName = `chunk-${offset / CHUNK_SIZE}.${hash(json)}.json`;
    writeFileSync(join(metaDir, fileName), json);
    chunks.push({ file: fileName, count: slice.length });
  }

  // One standalone SVG per icon (F-DV-02).
  const svgDir = join(SVG_OUT, prefix);
  mkdirSync(svgDir, { recursive: true });
  for (const { name, icon } of iconRecords) {
    const w = icon.width ?? defaultWidth;
    const h = icon.height ?? defaultHeight;
    writeFileSync(
      join(svgDir, `${name}.svg`),
      `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${icon.body}</svg>`,
    );
  }

  // Sample icons for cards / OG images.
  const sampleNames = (Array.isArray(info.samples) ? info.samples : [])
    .filter((name) => raw.icons[name] && !raw.icons[name]!.hidden)
    .slice(0, 6);
  if (sampleNames.length < 6) {
    for (const { name } of iconRecords) {
      if (sampleNames.length >= 6) break;
      if (!sampleNames.includes(name)) sampleNames.push(name);
    }
  }
  const samples = sampleNames.map((name) => ({
    name,
    body: raw.icons[name]!.body,
  }));

  const license = {
    title: info.license?.title ?? "Unknown",
    ...(info.license?.spdx ? { spdx: info.license.spdx } : {}),
    ...(info.license?.url ? { url: info.license.url } : {}),
  };

  const summary: CollectionSummary = {
    prefix,
    name: info.name ?? prefix,
    total: iconRecords.length,
    author: {
      name: info.author?.name ?? "Unknown",
      ...(info.author?.url ? { url: info.author.url } : {}),
    },
    license,
    category: collectionCategory,
    tags,
    palette: Boolean(info.palette),
    height: info.height ?? defaultHeight,
    lastModified: raw.lastModified ?? 0,
    ...(raw.info?.version ? { version: String(raw.info.version) } : {}),
    samples: sampleNames,
    styles: ordered([...styleUnion]),
    categoryCount: categories.length,
  };

  for (const [alias, parent] of Object.entries(aliases)) {
    const bucket = searchExtras.get(parent);
    if (!bucket) continue;
    bucket.add(alias.replace(/[-_]+/g, " "));
    for (const extra of synonymExtras(splitName(alias))) bucket.add(extra);
  }

  const search = iconRecords.map(({ name }) => ({
    name,
    text: [name.replace(/[-_]+/g, " "), ...(searchExtras.get(name) ?? [])]
      .join(" ")
      .toLowerCase(),
  }));

  const meta: CollectionMeta = {
    ...summary,
    categories,
    aliases,
    chunks,
  };

  writeJson(join(metaDir, "meta.json"), meta);
  writeJson(join(DATA_OUT, `${prefix}.json`), meta);
  writeJson(join(metaDir, "names.json"), iconRecords.map(({ name }) => name));
  writeJson(join(metaDir, "aliases.json"), aliases);
  writeJson(
    join(metaDir, "version.json"),
    { prefix, lastModified: summary.lastModified, version: summary.version ?? null },
    true,
  );

  return { summary, meta, samples, search };
}

// ── main ───────────────────────────────────────────────────────────────────

mkdirSync(DATA_OUT, { recursive: true });
mkdirSync(SVG_OUT, { recursive: true });
mkdirSync(GENERATED, { recursive: true });

const built: Record<string, BuiltCollection> = {};
for (const prefix of selected) {
  const t0 = performance.now();
  try {
    built[prefix] = buildCollection(prefix);
    const ms = Math.round(performance.now() - t0);
    console.log(
      `  ✓ ${prefix.padEnd(12)} ${String(built[prefix]!.summary.total).padStart(6)} icons  ${ms}ms`,
    );
  } catch (error) {
    console.error(`  ✗ ${prefix}:`, (error as Error).message);
    process.exitCode = 1;
  }
}

const summaries = Object.values(built).map((c) => c.summary);
const totals = {
  collections: summaries.length,
  icons: summaries.reduce((sum, c) => sum + c.total, 0),
};

writeJson(join(DATA_OUT, "collections.json"), {
  generatedAt: new Date().toISOString(),
  totals,
  collections: summaries,
});

const prefixes = Object.keys(built);
const shapeSource = hash(
  JSON.stringify(
    Object.entries(built).map(([prefix, { meta }]) => [
      prefix,
      meta.lastModified,
      meta.chunks.map((chunk) => chunk.file),
    ]),
  ),
);
const searchIcons: [number, string, string][] = [];
for (const [index, prefix] of prefixes.entries()) {
  for (const entry of built[prefix]!.search) {
    searchIcons.push([index, entry.name, entry.text]);
  }
}
for (const entry of readdirSync(DATA_OUT)) {
  if (entry.startsWith("search-index.")) rmSync(join(DATA_OUT, entry));
}
const searchPayload = JSON.stringify({ v: 1, prefixes, icons: searchIcons });
const searchHash = hash(searchPayload);
const searchFile = `search-index.${searchHash}.json`;
writeFileSync(join(DATA_OUT, searchFile), searchPayload);

writeJson(
  join(DATA_OUT, "manifest.json"),
  {
    generatedAt: new Date().toISOString(),
    totals,
    search: { file: searchFile, count: searchIcons.length },
    shapeSource,
    sets: Object.fromEntries(
      Object.entries(built).map(([prefix, { meta }]) => [
        prefix,
        {
          lastModified: meta.lastModified,
          version: meta.version ?? null,
          chunks: meta.chunks,
        },
      ]),
    ),
  },
  true,
);

writeFileSync(
  join(GENERATED, "search.ts"),
  `// AUTO-GENERATED by scripts/build-data.ts — do not edit.
export const searchIndex = {
  url: "/data/${searchFile}",
  hash: "${searchHash}",
  count: ${searchIcons.length},
} as const;
`,
);

// Host-level redirects: alias → canonical icon, page 1 → collection root.
const redirects: string[] = [
  "# Generated by scripts/build-data.ts",
  "/zh / 301",
  "/zh/* /:splat 301",
];
for (const prefix of Object.keys(built)) {
  const meta = built[prefix]!.meta;
  redirects.push(`/data/${prefix}.json /data/${prefix}/meta.json 200`);
  redirects.push(`/icons/${prefix}/page/1 /icons/${prefix} 301`);
  redirects.push(`/en/icons/${prefix}/page/1 /en/icons/${prefix} 301`);
  for (const [alias, parent] of Object.entries(meta.aliases)) {
    redirects.push(`/icons/${prefix}/${alias} /icons/${prefix}/${parent} 301`);
    redirects.push(`/en/icons/${prefix}/${alias} /en/icons/${prefix}/${parent} 301`);
  }
}
writeFileSync(join(ROOT, "public", "_redirects"), redirects.join("\n") + "\n");

const generated = `// AUTO-GENERATED by scripts/build-data.ts — do not edit.
import type { CollectionSummary } from "../lib/types";

export const collections: CollectionSummary[] = ${JSON.stringify(summaries, null, 2)};

export const totals = ${JSON.stringify(totals, null, 2)} as const;

export const collectionSamples: Record<
  string,
  { name: string; body: string }[]
> = ${JSON.stringify(
  Object.fromEntries(
    Object.entries(built).map(([prefix, { samples }]) => [prefix, samples]),
  ),
  null,
  2,
)};
`;
writeFileSync(join(GENERATED, "collections.ts"), generated);

const seconds = ((performance.now() - started) / 1000).toFixed(1);
console.log(
  `\nBuilt ${totals.collections} icon sets, ${totals.icons.toLocaleString("en-US")} icons in ${seconds}s`,
);
