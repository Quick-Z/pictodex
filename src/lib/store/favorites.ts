import { signal } from "@preact/signals";
import { get, set } from "idb-keyval";
import { iconRef } from "./bag";

const FAV_ICONS_KEY = "pictodex:favorites:icons";
const FAV_SETS_KEY = "pictodex:favorites:collections";
const RECENT_KEY = "pictodex:recent:copied";

export const favoriteIcons = signal<string[]>([]);
export const favoriteCollections = signal<string[]>([]);
export const recentCopied = signal<string[]>([]);
export const favoritesReady = signal(false);

export function isFavorite(prefix: string, name: string): boolean {
  return favoriteIcons.value.includes(iconRef(prefix, name));
}

export function toggleFavorite(prefix: string, name: string): boolean {
  const ref = iconRef(prefix, name);
  const exists = favoriteIcons.value.includes(ref);
  favoriteIcons.value = exists
    ? favoriteIcons.value.filter((item) => item !== ref)
    : [...favoriteIcons.value, ref];
  void set(FAV_ICONS_KEY, favoriteIcons.value).catch(() => {});
  return !exists;
}

export function isFavoriteCollection(prefix: string): boolean {
  return favoriteCollections.value.includes(prefix);
}

export function toggleFavoriteCollection(prefix: string): boolean {
  const exists = favoriteCollections.value.includes(prefix);
  favoriteCollections.value = exists
    ? favoriteCollections.value.filter((item) => item !== prefix)
    : [...favoriteCollections.value, prefix];
  void set(FAV_SETS_KEY, favoriteCollections.value).catch(() => {});
  return !exists;
}

export function recordCopied(prefix: string, name: string): void {
  const ref = iconRef(prefix, name);
  recentCopied.value = [
    ref,
    ...recentCopied.value.filter((item) => item !== ref),
  ].slice(0, 50);
  void set(RECENT_KEY, recentCopied.value).catch(() => {});
}

export async function hydrateFavorites(): Promise<void> {
  if (favoritesReady.value) return;
  try {
    const [icons, sets, recent] = await Promise.all([
      get<string[]>(FAV_ICONS_KEY),
      get<string[]>(FAV_SETS_KEY),
      get<string[]>(RECENT_KEY),
    ]);
    if (Array.isArray(icons)) favoriteIcons.value = icons;
    if (Array.isArray(sets)) favoriteCollections.value = sets;
    if (Array.isArray(recent)) recentCopied.value = recent.slice(0, 50);
  } catch {
    /* ignore */
  }
  favoritesReady.value = true;
}

export interface Backup {
  version: 1;
  bag: string[];
  favoriteIcons: string[];
  favoriteCollections: string[];
  recentCopied: string[];
}

export function exportBackup(
  bag: string[],
  settings?: unknown,
): Backup & { settings?: unknown } {
  return {
    version: 1,
    bag,
    favoriteIcons: favoriteIcons.value,
    favoriteCollections: favoriteCollections.value,
    recentCopied: recentCopied.value,
    settings,
  };
}

export async function importBackup(json: unknown): Promise<boolean> {
  if (!json || typeof json !== "object") return false;
  const data = json as Partial<Backup>;
  if (!Array.isArray(data.favoriteIcons) && !Array.isArray(data.bag)) return false;
  if (Array.isArray(data.favoriteIcons)) {
    favoriteIcons.value = data.favoriteIcons.filter((v) => typeof v === "string");
    await set(FAV_ICONS_KEY, favoriteIcons.value);
  }
  if (Array.isArray(data.favoriteCollections)) {
    favoriteCollections.value = data.favoriteCollections.filter(
      (v) => typeof v === "string",
    );
    await set(FAV_SETS_KEY, favoriteCollections.value);
  }
  if (Array.isArray(data.recentCopied)) {
    recentCopied.value = data.recentCopied.slice(0, 50);
    await set(RECENT_KEY, recentCopied.value);
  }
  return true;
}
