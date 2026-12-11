import { signal } from "@preact/signals";
import { get, set } from "idb-keyval";
import type { NameCase } from "../types";

export type CopyFormat =
  | "svg"
  | "symbol"
  | "dataurl"
  | "base64"
  | "jsx"
  | "tsx"
  | "react"
  | "vue"
  | "svelte"
  | "solid"
  | "qwik"
  | "astro"
  | "react-native"
  | "iconify"
  | "unocss"
  | "tailwind"
  | "unplugin";

export type Density = "s" | "m" | "l";
export type PanelPosition = "fixed" | "overlay";
export type LicenseFilter = "all" | "free" | "attribution" | "other";

export interface Settings {
  format: CopyFormat;
  naming: NameCase;
  density: Density;
  showNames: boolean;
  panel: PanelPosition;
  license: LicenseFilter;
  locale: "en" | "zh";
}

export const FORMAT_LABELS: Record<CopyFormat, string> = {
  svg: "SVG",
  symbol: "SVG Symbol",
  dataurl: "Data URL",
  base64: "Base64",
  jsx: "JSX",
  tsx: "TSX",
  react: "React component",
  vue: "Vue component",
  svelte: "Svelte component",
  solid: "Solid component",
  qwik: "Qwik component",
  astro: "Astro component",
  "react-native": "React Native",
  iconify: "Iconify name",
  unocss: "UnoCSS class",
  tailwind: "Tailwind class",
  unplugin: "unplugin-icons",
};

export const DEFAULT_SETTINGS: Settings = {
  format: "svg",
  naming: "kebab",
  density: "m",
  showNames: false,
  panel: "fixed",
  license: "all",
  locale: "en",
};

const SETTINGS_KEY = "pictodex:settings";

export const settings = signal<Settings>(DEFAULT_SETTINGS);
export const settingsReady = signal(false);

export async function hydrateSettings(): Promise<void> {
  if (settingsReady.value) return;
  try {
    const saved = await get<Partial<Settings>>(SETTINGS_KEY);
    if (saved) settings.value = { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    /* private mode / first run */
  }
  settingsReady.value = true;
}

export function updateSettings(patch: Partial<Settings>): void {
  settings.value = { ...settings.value, ...patch };
  void set(SETTINGS_KEY, settings.value).catch(() => {});
}

export function setFormat(format: CopyFormat): void {
  updateSettings({ format });
}
