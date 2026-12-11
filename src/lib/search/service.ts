import type { SearchableIcon } from "../search/engine";
import { asset } from "../base";

export interface GlobalHit {
  prefix: string;
  name: string;
  ranges: [number, number][];
}

interface Pending {
  resolve: (hits: GlobalHit[]) => void;
  reject: (error: Error) => void;
}

let worker: Worker | null = null;
let loadedUrl: string | null = null;
let loadPromise: Promise<void> | null = null;
let nextId = 0;
const pending = new Map<number, Pending>();
let readyResolve: (() => void) | null = null;
let readyTimer: ReturnType<typeof setTimeout> | null = null;
let fallback: SearchableIcon[] | null = null;

async function loadFallback(url: string): Promise<void> {
  const response = await fetch(url, { credentials: "omit" });
  const data = (await response.json()) as {
    prefixes: string[];
    icons: [number, string, string][];
  };
  fallback = data.icons.map(([prefixIndex, name, text]) => ({
    prefix: data.prefixes[prefixIndex] ?? "unknown",
    name,
    text,
  }));
}

function settleReady(): void {
  if (readyTimer) clearTimeout(readyTimer);
  readyTimer = null;
  readyResolve?.();
  readyResolve = null;
}

function degrade(error?: Error): void {
  worker?.terminate();
  worker = null;
  for (const entry of pending.values()) entry.reject(error ?? new Error("search worker failed"));
  pending.clear();
  if (loadedUrl && !fallback) void loadFallback(asset(loadedUrl)).finally(settleReady);
  else settleReady();
}

function spawn(url: string): Worker | null {
  if (typeof Worker === "undefined") return null;
  try {
    const instance = new Worker(new URL("../../workers/search.worker.ts", import.meta.url), {
      type: "module",
    });
    instance.onmessage = (event: MessageEvent) => {
      const message = event.data as
        | { type: "ready"; count: number }
        | { type: "error"; message: string }
        | { type: "results"; id: number; results: GlobalHit[] };
      if (message.type === "ready") {
        settleReady();
        return;
      }
      if (message.type === "error") {
        degrade(new Error(message.message));
        return;
      }
      const entry = pending.get(message.id);
      if (entry) {
        pending.delete(message.id);
        entry.resolve(message.results);
      }
    };
    instance.onerror = () => degrade(new Error("search worker crashed"));
    instance.postMessage({ type: "load", url: asset(url) });
    return instance;
  } catch {
    return null;
  }
}

export function loadGlobalIndex(url: string): Promise<void> {
  if (loadedUrl === url && loadPromise) return loadPromise;
  loadedUrl = url;
  worker = spawn(url);
  loadPromise = new Promise<void>((resolve) => {
    readyResolve = resolve;
    readyTimer = setTimeout(() => {
      if (!fallback) degrade(new Error("search worker timeout"));
    }, 5000);
    if (!worker) degrade(new Error("search worker unavailable"));
  });
  return loadPromise;
}

export async function globalSearch(
  query: string,
  options: { prefixes?: string[]; limit?: number } = {},
): Promise<GlobalHit[]> {
  if (!query.trim()) return [];
  if (worker) {
    const id = nextId++;
    return new Promise<GlobalHit[]>((resolve, reject) => {
      pending.set(id, { resolve, reject });
      worker!.postMessage({
        type: "search",
        id,
        query,
        prefixes: options.prefixes,
        limit: options.limit ?? 300,
      });
    });
  }
  if (!fallback) return [];
  const { searchIcons } = await import("../search/engine");
  const pool = options.prefixes?.length
    ? fallback.filter((icon) => options.prefixes!.includes(icon.prefix))
    : fallback;
  return searchIcons(pool, query, { limit: options.limit ?? 300 }).map((result) => ({
    prefix: result.icon.prefix,
    name: result.icon.name,
    ranges: result.ranges,
  }));
}
