import type { LicenseGroup } from "./types";

/**
 * SPDX identifiers that allow commercial use without attribution.
 * Everything else is bucketed as "attribution" (needs a credit) or "other".
 */
const FREE_SPDX = new Set(
  [
    "MIT",
    "MIT-0",
    "Apache-2.0",
    "ISC",
    "BSD-2-Clause",
    "BSD-3-Clause",
    "0BSD",
    "CC0-1.0",
    "Unlicense",
    "WTFPL",
    "OFL-1.1",
    "OFL-1.1-no-RFN",
    "Zlib",
    "BlueOak-1.0.0",
  ].map((s) => s.toLowerCase()),
);

const ATTRIBUTION_PREFIXES = ["cc-by", "cc by", "gfdl", "cc-by-sa"];

export function licenseGroup(license: {
  title?: string;
  spdx?: string;
}): LicenseGroup {
  const candidates = [license.spdx, license.title]
    .filter((v): v is string => Boolean(v))
    .map((v) => v.trim().toLowerCase());

  if (candidates.length === 0) return "other";

  for (const value of candidates) {
    if (FREE_SPDX.has(value)) return "free";
  }
  for (const value of candidates) {
    if (ATTRIBUTION_PREFIXES.some((p) => value.startsWith(p))) {
      return "attribution";
    }
  }
  return "other";
}

export function licenseLabel(license: { title?: string; spdx?: string }): string {
  return license.spdx || license.title || "Unknown";
}

/** Short, copy-pasteable credit line for attribution-required collections. */
export function attributionText(
  collectionName: string,
  author: string,
  license: string,
): string {
  return `${collectionName} icon by ${author}, licensed under ${license}.`;
}
