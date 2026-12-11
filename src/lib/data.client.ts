import type { ChunkIcon, CollectionMeta, IconChunk } from "./types";
import { asset } from "./base";

const metaCache = new Map<string, Promise<CollectionMeta>>();
const chunkCache = new Map<string, Promise<IconChunk>>();

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { credentials: "omit" });
  if (!response.ok) throw new Error(`Failed to load ${url}: ${response.status}`);
  return (await response.json()) as T;
}

export function loadMeta(prefix: string): Promise<CollectionMeta> {
  let pending = metaCache.get(prefix);
  if (!pending) {
    pending = fetchJson<CollectionMeta>(asset(`/data/${prefix}/meta.json`));
    metaCache.set(prefix, pending);
  }
  return pending;
}

export function loadChunk(prefix: string, file: string): Promise<IconChunk> {
  const key = `${prefix}/${file}`;
  let pending = chunkCache.get(key);
  if (!pending) {
    pending = fetchJson<IconChunk>(asset(`/data/${prefix}/${file}`));
    chunkCache.set(key, pending);
  }
  return pending;
}

export interface LoadedCollection {
  meta: CollectionMeta;
  icons: ChunkIcon[];
}

export async function loadAllIcons(
  prefix: string,
  onChunk?: (icons: ChunkIcon[], meta: CollectionMeta) => void,
): Promise<LoadedCollection> {
  const meta = await loadMeta(prefix);
  const icons: ChunkIcon[] = [];
  for (const chunk of meta.chunks) {
    const data = await loadChunk(prefix, chunk.file);
    icons.push(...data.icons);
    onChunk?.(data.icons, meta);
  }
  return { meta, icons };
}

export function iconUrl(prefix: string, name: string): string {
  return asset(`/svg/${prefix}/${name}.svg`);
}

export function dataUrl(prefix: string): string {
  return asset(`/data/${prefix}/meta.json`);
}

const namesCache = new Map<string, Promise<string[]>>();

export function loadNames(prefix: string): Promise<string[]> {
  let pending = namesCache.get(prefix);
  if (!pending) {
    pending = fetchJson<string[]>(asset(`/data/${prefix}/names.json`));
    namesCache.set(prefix, pending);
  }
  return pending;
}

/** Resolve icon bodies for a set of search hits, fetching only touched chunks. */
export async function loadIconsByRef(
  refs: { prefix: string; name: string }[],
): Promise<Map<string, ChunkIcon>> {
  const output = new Map<string, ChunkIcon>();
  const byPrefix = new Map<string, string[]>();
  for (const ref of refs) {
    const list = byPrefix.get(ref.prefix) ?? [];
    list.push(ref.name);
    byPrefix.set(ref.prefix, list);
  }

  await Promise.all(
    [...byPrefix.entries()].map(async ([prefix, names]) => {
      const [meta, allNames] = await Promise.all([loadMeta(prefix), loadNames(prefix)]);
      const chunks = new Set<number>();
      for (const name of names) {
        const index = allNames.indexOf(name);
        if (index >= 0) chunks.add(Math.floor(index / 512));
      }
      await Promise.all(
        [...chunks].map(async (chunkIndex) => {
          const ref = meta.chunks[chunkIndex];
          if (!ref) return;
          const chunk = await loadChunk(prefix, ref.file);
          for (const icon of chunk.icons) {
            output.set(`${prefix}:${icon.name}`, icon);
          }
        }),
      );
    }),
  );

  return output;
}

