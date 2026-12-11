export type TermMode = "fuzzy" | "exact" | "prefix" | "suffix";

export interface Term {
  value: string;
  mode: TermMode;
  raw: string;
}

export interface ParsedQuery {
  terms: Term[];
  excluded: string[];
  orGroups: string[][];
  /** The terms that came from backtick groups, for highlighting fallbacks. */
  raw: string;
}

const OR_GROUP = /`([^`]+)`/g;

export function parseQuery(input: string): ParsedQuery {
  const orGroups: string[][] = [];
  let rest = input.replace(OR_GROUP, (_m, group: string) => {
    const alternatives = group
      .split(/[\s,|]+/)
      .map((word) => word.trim().toLowerCase())
      .filter(Boolean);
    if (alternatives.length > 0) orGroups.push(alternatives);
    return " ";
  });

  const terms: Term[] = [];
  const excluded: string[] = [];

  for (const token of rest.split(/\s+/).filter(Boolean)) {
    let value = token;
    let mode: TermMode = "fuzzy";

    if (value.startsWith("!")) {
      const plain = value.slice(1).toLowerCase();
      if (plain) excluded.push(plain);
      continue;
    }
    if (value.startsWith("'")) {
      mode = "exact";
      value = value.slice(1);
    } else if (value.startsWith("^")) {
      mode = "prefix";
      value = value.slice(1);
    } else if (value.endsWith("$")) {
      mode = "suffix";
      value = value.slice(0, -1);
    }
    if (value.endsWith("$") && mode !== "suffix") {
      mode = "suffix";
      value = value.slice(0, -1);
    }
    value = value.toLowerCase().trim();
    if (value) terms.push({ value, mode, raw: token });
  }

  return { terms, excluded, orGroups, raw: input.trim().toLowerCase() };
}

export function isPlainQuery(query: ParsedQuery): boolean {
  return (
    query.terms.length === 0 ||
    (query.terms.every((t) => t.mode === "fuzzy") &&
      query.orGroups.length === 0 &&
      query.excluded.length === 0)
  );
}

export interface SearchableIcon {
  prefix: string;
  name: string;
  /** Lowercase haystack: name + categories + synonyms. */
  text: string;
}

function words(text: string): string[] {
  return text.split(/[\s,;|/]+/).filter(Boolean);
}

function matchTerm(icon: SearchableIcon, term: Term): boolean {
  const name = icon.name.toLowerCase();
  switch (term.mode) {
    case "exact":
      return name === term.value || words(icon.text).includes(term.value);
    case "prefix":
      return name.startsWith(term.value);
    case "suffix":
      return name.endsWith(term.value);
    default:
      return icon.text.includes(term.value) || name.includes(term.value);
  }
}

export function matchesQuery(icon: SearchableIcon, query: ParsedQuery): boolean {
  if (query.excluded.some((value) => icon.text.includes(value))) return false;
  if (!query.terms.every((term) => matchTerm(icon, term))) return false;
  for (const alternatives of query.orGroups) {
    if (!alternatives.some((value) => icon.text.includes(value))) return false;
  }
  return true;
}

export function scoreIcon(icon: SearchableIcon, query: ParsedQuery): number {
  const name = icon.name.toLowerCase();
  const queryText = query.terms.map((t) => t.value).join(" ");
  if (!queryText && query.orGroups.length === 0) return 0;

  let score = 0;
  const primary = query.terms[0]?.value ?? query.orGroups[0]?.[0] ?? "";
  if (!primary) return 1;
  if (name === primary) score += 120;
  else if (name.startsWith(primary)) score += 80;
  else if (new RegExp(`(^|[-_ ])${escapeRegExp(primary)}`).test(name)) score += 60;
  else if (name.includes(primary)) score += 40;
  else if (icon.text.includes(primary)) score += 20;

  for (const term of query.terms) {
    if (name === term.value) score += 30;
    else if (name.startsWith(term.value)) score += 12;
  }
  score -= Math.min(name.length, 40) / 20;
  return score;
}

export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Character ranges in the icon name that match the primary term. */
export function highlightRanges(name: string, query: ParsedQuery): [number, number][] {
  const primary = query.terms[0]?.value ?? query.orGroups[0]?.[0];
  if (!primary) return [];
  const lower = name.toLowerCase();
  const ranges: [number, number][] = [];
  let index = lower.indexOf(primary);
  while (index !== -1) {
    ranges.push([index, index + primary.length]);
    index = lower.indexOf(primary, index + primary.length);
  }
  return ranges;
}
