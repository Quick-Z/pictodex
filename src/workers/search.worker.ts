/// <reference lib="webworker" />
import { searchIcons, type SearchableIcon } from "../lib/search/engine";

interface IndexFile {
  v: number;
  prefixes: string[];
  icons: [number, string, string][];
}

let index: IndexFile | null = null;
let searchable: SearchableIcon[] | null = null;

function ensureSearchable(): SearchableIcon[] {
  if (!index) throw new Error("Index not loaded");
  if (!searchable) {
    searchable = index.icons.map(([prefixIndex, name, text]) => ({
      prefix: index!.prefixes[prefixIndex] ?? "unknown",
      name,
      text,
    }));
  }
  return searchable;
}

self.onmessage = async (event: MessageEvent) => {
  const message = event.data as
    | { type: "load"; url: string }
    | { type: "search"; id: number; query: string; prefixes?: string[]; limit?: number };

  if (message.type === "load") {
    try {
      const response = await fetch(message.url, { credentials: "omit" });
      index = (await response.json()) as IndexFile;
      searchable = null;
      self.postMessage({ type: "ready", count: index.icons.length });
    } catch (error) {
      self.postMessage({ type: "error", message: (error as Error).message });
    }
    return;
  }

  if (message.type === "search") {
    if (!index) {
      self.postMessage({ type: "error", message: "Index not loaded" });
      return;
    }
    try {
      const pool = message.prefixes?.length
        ? ensureSearchable().filter((icon) => message.prefixes!.includes(icon.prefix))
        : ensureSearchable();
      const results = searchIcons(pool, message.query, {
        limit: message.limit ?? 300,
      });
      self.postMessage({
        type: "results",
        id: message.id,
        results: results.map((result) => ({
          prefix: result.icon.prefix,
          name: result.icon.name,
          ranges: result.ranges,
        })),
      });
    } catch (error) {
      self.postMessage({ type: "error", message: (error as Error).message });
    }
  }
};
