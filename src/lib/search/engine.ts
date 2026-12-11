import uFuzzy from "@leeoniya/ufuzzy";
import {
  type ParsedQuery,
  type SearchableIcon,
  highlightRanges,
  isPlainQuery,
  matchesQuery,
  parseQuery,
  scoreIcon,
} from "./query";

const uf = new uFuzzy({ intraMode: 1, interLft: 1, interRgt: 1, intraIns: 2 });

export interface SearchResult {
  icon: SearchableIcon;
  score: number;
  ranges: [number, number][];
}

export interface SearchOptions {
  limit?: number;
  /** Skip fuzzy fallback (used by the global worker on huge indexes). */
  fuzzy?: boolean;
}

export function searchIcons(
  icons: SearchableIcon[],
  input: string,
  options: SearchOptions = {},
): SearchResult[] {
  const limit = options.limit ?? 500;
  const query = parseQuery(input);
  if (!query.terms.length && !query.orGroups.length) {
    return icons.slice(0, limit).map((icon) => ({ icon, score: 0, ranges: [] }));
  }

  let matches = icons.filter((icon) => matchesQuery(icon, query));

  if (
    options.fuzzy !== false &&
    matches.length < 8 &&
    isPlainQuery(query) &&
    input.trim().length > 2
  ) {
    const haystack = icons.map((icon) => icon.name);
    const [idxs] = uf.search(haystack, input.trim().toLowerCase(), 0, limit);
    if (idxs && idxs.length > matches.length) {
      const seen = new Set(matches.map((icon) => `${icon.prefix}:${icon.name}`));
      for (const index of idxs) {
        const icon = icons[index];
        if (!icon) continue;
        const key = `${icon.prefix}:${icon.name}`;
        if (seen.has(key)) continue;
        if (query.excluded.some((value) => icon.text.includes(value))) continue;
        seen.add(key);
        matches.push(icon);
      }
    }
  }

  const scored = matches.map((icon) => ({
    icon,
    score: scoreIcon(icon, query),
    ranges: highlightRanges(icon.name, query),
  }));

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.icon.name.length - b.icon.name.length ||
      a.icon.name.localeCompare(b.icon.name),
  );

  return scored.slice(0, limit);
}

export function buildSearchText(
  name: string,
  extra: string[] | string = [],
): string {
  const extras = Array.isArray(extra) ? extra : [extra];
  return [name.replace(/[-_]+/g, " "), ...extras]
    .join(" ")
    .toLowerCase();
}

export type { ParsedQuery, SearchableIcon };
export { parseQuery, highlightRanges };
