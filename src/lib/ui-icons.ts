import { createRequire } from "node:module";

/**
 * UI chrome icons come from Lucide at build time and are inlined into the HTML
 * (docs › 组件规范 › 界面自身的图标). Nothing is fetched at runtime.
 */
const require = createRequire(import.meta.url);

interface IconifyFile {
  width?: number;
  height?: number;
  icons: Record<string, { body: string; width?: number; height?: number }>;
  aliases?: Record<string, { parent: string }>;
}

export type UiIconName =
  | "search"
  | "x"
  | "sun"
  | "moon"
  | "monitor"
  | "github"
  | "heart"
  | "shopping-bag"
  | "settings"
  | "chevron-down"
  | "check"
  | "copy"
  | "download"
  | "external-link"
  | "arrow-left"
  | "arrow-right"
  | "menu"
  | "filter"
  | "command"
  | "languages"
  | "info"
  | "triangle-alert"
  | "loader"
  | "grid-2x2"
  | "list"
  | "palette"
  | "code"
  | "link"
  | "trash-2"
  | "plus"
  | "star"
  | "clock"
  | "pencil"
  | "sparkles";

interface ResolvedIcon {
  width: number;
  height: number;
  body: string;
}

/** Serialise a UI icon as an inline <svg> string (used by islands). */
export function renderUiSvg(
  name: UiIconName,
  size = 16,
  strokeWidth = 1.75,
): string {
  const icon = getUiIcon(name);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${icon.width} ${icon.height}" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icon.body}</svg>`;
}

let cache: Map<string, ResolvedIcon> | null = null;

export function getUiIcon(name: UiIconName): ResolvedIcon {
  if (!cache) cache = load();
  const icon = cache.get(name);
  if (!icon) throw new Error(`[ui-icons] unknown lucide icon: ${name}`);
  return icon;
}

function load(): Map<string, ResolvedIcon> {
  const file = require("@iconify/json/json/lucide.json") as IconifyFile;
  const width = file.width ?? 24;
  const height = file.height ?? 24;
  const map = new Map<string, ResolvedIcon>();

  const resolve = (name: string, depth = 0): ResolvedIcon | undefined => {
    if (depth > 5) return undefined;
    const direct = file.icons[name];
    if (direct) {
      return {
        width: direct.width ?? width,
        height: direct.height ?? height,
        body: normalize(direct.body),
      };
    }
    const alias = file.aliases?.[name];
    if (alias) return resolve(alias.parent, depth + 1);
    return undefined;
  };

  for (const name of UI_ICON_NAMES) {
    const icon = resolve(name);
    if (icon) map.set(name, icon);
  }
  return map;
}

/** Normalise Lucide bodies to inherit stroke width from the <svg> element. */
function normalize(body: string): string {
  return body
    .replace(/\sstroke-width="[^"]*"/g, "")
    .replace(/\sstroke="currentColor"/g, "")
    .replace(/\sfill="none"/g, "");
}

const UI_ICON_NAMES: UiIconName[] = [
  "search",
  "x",
  "sun",
  "moon",
  "monitor",
  "github",
  "heart",
  "shopping-bag",
  "settings",
  "chevron-down",
  "check",
  "copy",
  "download",
  "external-link",
  "arrow-left",
  "arrow-right",
  "menu",
  "filter",
  "command",
  "languages",
  "info",
  "triangle-alert",
  "loader",
  "grid-2x2",
  "list",
  "palette",
  "code",
  "link",
  "trash-2",
  "plus",
  "star",
  "clock",
  "pencil",
  "sparkles",
];
