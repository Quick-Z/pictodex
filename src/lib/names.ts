import type { NameCase } from "./types";

/** Split "arrow-right-2" / "arrowRight" / "arrow_right" into lowercase words. */
export function splitName(name: string): string[] {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((w) => w.toLowerCase());
}

export function formatName(name: string, style: NameCase): string {
  const words = splitName(name);
  if (words.length === 0) return name;
  switch (style) {
    case "camel":
      return words
        .map((w, i) => (i === 0 ? w : w.charAt(0).toUpperCase() + w.slice(1)))
        .join("");
    case "pascal":
      return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("");
    case "kebab":
    default:
      return words.join("-");
  }
}

/** "arrow-right" → "Arrow Right" (used in H1s and alt text). */
export function titleFromName(name: string): string {
  return splitName(name)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
