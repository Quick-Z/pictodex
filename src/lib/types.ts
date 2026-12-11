/** Shared data shapes. These mirror what scripts/build-data.ts writes. */

export interface Author {
  name: string;
  url?: string;
}

export interface License {
  title: string;
  spdx?: string;
  url?: string;
}

export interface CollectionSummary {
  prefix: string;
  name: string;
  total: number;
  author: Author;
  license: License;
  /** Iconify collection category, e.g. "UI 24px", "Emoji". */
  category: string;
  tags: string[];
  palette: boolean;
  height: number;
  lastModified: number;
  version?: string;
  samples: string[];
  /** Heuristic style flags computed from SVG bodies (F-HM-05). */
  styles: StyleFlag[];
  /** Number of categories derived from icon names. */
  categoryCount: number;
}

export interface CategorySummary {
  slug: string;
  count: number;
}

export interface CollectionMeta extends CollectionSummary {
  categories: CategorySummary[];
  /** alias name → canonical icon name. Served as 301s. */
  aliases: Record<string, string>;
  chunks: ChunkRef[];
}

export interface ChunkRef {
  file: string;
  count: number;
}

export interface ChunkIcon {
  /** Canonical icon name, e.g. "arrow-right". */
  name: string;
  /** SVG inner markup, no outer <svg>. */
  body: string;
  width: number;
  height: number;
  categories: string[];
}

export interface IconChunk {
  prefix: string;
  defaultWidth: number;
  defaultHeight: number;
  icons: ChunkIcon[];
}

export type StyleFlag =
  | "stroke"
  | "fill"
  | "duotone"
  | "colorful"
  | "pixel"
  | "animated";

export type LicenseGroup = "free" | "attribution" | "other";

export type NameCase = "kebab" | "camel" | "pascal";
