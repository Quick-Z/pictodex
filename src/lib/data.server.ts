import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type {
  ChunkIcon,
  CollectionMeta,
  CollectionSummary,
} from "./types";

const DATA_DIR = resolve(process.cwd(), "public/data");

const cache = new Map<string, unknown>();

function readJson<T>(file: string): T {
  if (!existsSync(file)) {
    throw new Error(
      `Missing ${file} — run \`pnpm data\` before building pages.`,
    );
  }
  const key = file;
  if (cache.has(key)) return cache.get(key) as T;
  const value = JSON.parse(readFileSync(file, "utf8")) as T;
  cache.set(key, value);
  return value;
}

export function getCollections(): CollectionSummary[] {
  return readJson<{ collections: CollectionSummary[] }>(
    join(DATA_DIR, "collections.json"),
  ).collections;
}

/** Strip fields the client never needs (aliases dominate meta size for mdi). */
export function clientMeta(meta: CollectionMeta): CollectionMeta {
  return { ...meta, aliases: {} };
}

export function getMeta(prefix: string): CollectionMeta {
  return readJson<CollectionMeta>(join(DATA_DIR, prefix, "meta.json"));
}

export function getIcons(prefix: string): ChunkIcon[] {
  const key = `icons:${prefix}`;
  if (cache.has(key)) return cache.get(key) as ChunkIcon[];
  const meta = getMeta(prefix);
  const icons: ChunkIcon[] = [];
  for (const chunk of meta.chunks) {
    const data = readJson<{ icons: ChunkIcon[] }>(
      join(DATA_DIR, prefix, chunk.file),
    );
    icons.push(...data.icons);
  }
  cache.set(key, icons);
  return icons;
}

export function getIcon(prefix: string, name: string): ChunkIcon | undefined {
  return getIcons(prefix).find((icon) => icon.name === name);
}

export function iconPageIcons(prefix: string): ChunkIcon[] {
  const limit = Number(process.env.ICON_PAGE_LIMIT ?? 0);
  const icons = getIcons(prefix);
  return limit > 0 ? icons.slice(0, limit) : icons;
}

export function getAliases(prefix: string): Record<string, string> {
  return readJson<Record<string, string>>(join(DATA_DIR, prefix, "aliases.json"));
}

const pagesPerPage = 240;
export const PAGE_SIZE = pagesPerPage;

export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / pagesPerPage));
}

export function sameNameIcons(
  name: string,
  excludePrefix: string,
): { prefix: string; label: string }[] {
  return getCollections()
    .filter((collection) => collection.prefix !== excludePrefix)
    .filter((collection) => getIcons(collection.prefix).some((icon) => icon.name === name))
    .map((collection) => ({ prefix: collection.prefix, label: collection.name }));
}

export function similarIcons(
  prefix: string,
  name: string,
  limit = 24,
): ChunkIcon[] {
  const words = (value: string) => value.split(/[-_0-9]+/).filter(Boolean);
  const target = words(name);
  return getIcons(prefix)
    .filter((icon) => icon.name !== name)
    .map((icon) => {
      const parts = words(icon.name);
      let score = 0;
      for (const word of target) if (parts.includes(word)) score += 10;
      if (icon.name.startsWith(target[0] ?? "")) score += 3;
      if (icon.name.includes(name) || name.includes(icon.name)) score += 6;
      return { icon, score };
    })
    .filter((entry) => entry.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.icon.name.length - b.icon.name.length ||
        a.icon.name.localeCompare(b.icon.name),
    )
    .slice(0, limit)
    .map((entry) => entry.icon);
}

export function categoryIcons(prefix: string, slug: string): ChunkIcon[] {
  return getIcons(prefix).filter((icon) => icon.categories.includes(slug));
}

export function totalIcons(): number {
  return getCollections().reduce((sum, collection) => sum + collection.total, 0);
}
