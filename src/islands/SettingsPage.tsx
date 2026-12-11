import { useEffect, useState } from "preact/hooks";
import { t, type Locale } from "../lib/i18n";
import {
  DEFAULT_SETTINGS,
  FORMAT_LABELS,
  settings,
  updateSettings,
  type CopyFormat,
} from "../lib/store/settings";
import { bag, addMany, clearBag } from "../lib/store/bag";
import { exportBackup, importBackup } from "../lib/store/favorites";
import { showToast } from "../lib/store/ui";
import { collections } from "../generated/collections";
import { searchIndex } from "../generated/search";
import { downloadBlob } from "../lib/export/bag";
import { clear as clearIdb } from "idb-keyval";
import type { NameCase } from "../lib/types";
import type { LicenseFilter, PanelPosition } from "../lib/store/settings";
import { asset } from "../lib/base";
import { localePath } from "../lib/i18n";

interface Props {
  locale: Locale;
}

const THEME_KEY = "pictodex:theme";
const OFFLINE_KEY = "pictodex:offline";
const CACHE_NAME = "pictodex-offline-v1";

type ThemePref = "light" | "dark" | "system";

function applyTheme(pref: ThemePref) {
  localStorage.setItem(THEME_KEY, pref);
  const dark =
    pref === "dark" ||
    (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.dataset.themePref = pref;
}

function readOffline(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(OFFLINE_KEY) ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}

function saveOffline(map: Record<string, number>) {
  localStorage.setItem(OFFLINE_KEY, JSON.stringify(map));
}

export default function SettingsPage({ locale }: Props) {
  const [theme, setThemeState] = useState<ThemePref>("system");
  const [offline, setOffline] = useState<Record<string, number>>({});
  const [progress, setProgress] = useState<Record<string, number>>({});

  useEffect(() => {
    const saved = localStorage.getItem(THEME_KEY) as ThemePref | null;
    if (saved === "light" || saved === "dark" || saved === "system") setThemeState(saved);
    setOffline(readOffline());
  }, []);

  async function downloadSet(prefix: string) {
    if (!("caches" in window)) {
      showToast("Cache API unsupported");
      return;
    }
    setProgress((current) => ({ ...current, [prefix]: 1 }));
    try {
      const metaResponse = await fetch(asset(`/data/${prefix}/meta.json`));
      const meta = (await metaResponse.json()) as {
        chunks: { file: string }[];
      };
      const urls = [
        asset(`/data/${prefix}/meta.json`),
        asset(`/data/${prefix}/names.json`),
        ...meta.chunks.map((chunk) => asset(`/data/${prefix}/${chunk.file}`)),
        asset(searchIndex.url),
      ];
      const cache = await caches.open(CACHE_NAME);
      let bytes = 0;
      for (const [index, url] of urls.entries()) {
        const response = await fetch(url);
        const buffer = await response.clone().arrayBuffer();
        bytes += buffer.byteLength;
        await cache.put(url, response);
        setProgress((current) => ({
          ...current,
          [prefix]: Math.round(((index + 1) / urls.length) * 100),
        }));
      }
      const next = { ...readOffline(), [prefix]: bytes };
      saveOffline(next);
      setOffline(next);
      showToast(`${prefix} · ${(bytes / 1024 / 1024).toFixed(1)} MB`);
    } catch {
      showToast("Download failed");
    } finally {
      setProgress((current) => {
        const copy = { ...current };
        delete copy[prefix];
        return copy;
      });
    }
  }

  async function removeSet(prefix: string) {
    if (!("caches" in window)) return;
    const cache = await caches.open(CACHE_NAME);
    const keys = await cache.keys();
    await Promise.all(
      keys
        .filter((request) => request.url.includes(`/data/${prefix}/`))
        .map((request) => cache.delete(request)),
    );
    const next = readOffline();
    delete next[prefix];
    saveOffline(next);
    setOffline(next);
  }

  function setTheme(next: ThemePref) {
    setThemeState(next);
    applyTheme(next);
  }

  async function exportData() {
    const data = exportBackup(bag.value, settings.value);
    downloadBlob(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      "pictodex-backup.json",
    );
  }

  async function importData(file: File | undefined) {
    if (!file) return;
    try {
      const json = JSON.parse(await file.text()) as {
        bag?: string[];
        settings?: Partial<typeof DEFAULT_SETTINGS>;
      };
      if (Array.isArray(json.bag)) {
        clearBag();
        addMany(json.bag.filter((value) => typeof value === "string"));
      }
      if (json.settings) updateSettings(json.settings);
      await importBackup(json);
      showToast("Imported");
    } catch {
      showToast("Import failed");
    }
  }

  async function clearAll() {
    if (!window.confirm(t(locale, "settingsPage.confirmClear"))) return;
    clearBag();
    await clearIdb();
    localStorage.removeItem(THEME_KEY);
    localStorage.removeItem(OFFLINE_KEY);
    localStorage.removeItem("pictodex:search-history");
    if ("caches" in window) await caches.delete(CACHE_NAME);
    window.location.reload();
  }

  const section = "rounded-panel border border-border p-4";
  const label = "text-caption text-tertiary";
  const row = "flex flex-wrap items-center justify-between gap-3 py-2";

  return (
    <div class="mx-auto max-w-3xl px-4 py-8 pb-24">
      <h1 class="text-h1 text-text">{t(locale, "settingsPage.title")}</h1>

      <section class={`mt-6 ${section}`}>
        <h2 class="text-h2 text-text">{t(locale, "settingsPage.appearance")}</h2>
        <div class={`${row} border-t border-border`}>
          <span class="text-small text-text">{t(locale, "theme.light")} / {t(locale, "theme.dark")}</span>
          <div class="segmented">
            {(["light", "dark", "system"] as ThemePref[]).map((value) => (
              <button key={value} type="button" class="segmented__option" aria-pressed={theme === value} onClick={() => setTheme(value)}>
                {t(locale, `settingsPage.${value === "system" ? "followSystem" : value}`)}
              </button>
            ))}
          </div>
        </div>
        <div class={row}>
          <span class="text-small text-text">{t(locale, "settingsPage.language")}</span>
          <div class="segmented">
            <a href={localePath("en", "/settings")} class="segmented__option" aria-pressed={locale === "en"}>English</a>
            <a href={localePath("zh", "/settings")} class="segmented__option" aria-pressed={locale === "zh"}>中文</a>
          </div>
        </div>
      </section>

      <section class={`mt-4 ${section}`}>
        <h2 class="text-h2 text-text">{t(locale, "settingsPage.copy")}</h2>
        <div class={`${row} border-t border-border`}>
          <span class="text-small text-text">{t(locale, "settingsPage.format")}</span>
          <select
            value={settings.value.format}
            onChange={(event) => updateSettings({ format: (event.target as HTMLSelectElement).value as CopyFormat })}
            class="h-8 max-w-[220px] rounded-control border border-border-strong bg-bg px-2 text-small text-text focus-ring"
          >
            {(Object.keys(FORMAT_LABELS) as CopyFormat[]).map((format) => (
              <option key={format} value={format}>{FORMAT_LABELS[format]}</option>
            ))}
          </select>
        </div>
        <div class={row}>
          <span class="text-small text-text">{t(locale, "settingsPage.naming")}</span>
          <div class="segmented">
            {(["kebab", "camel", "pascal"] as NameCase[]).map((value) => (
              <button key={value} type="button" class="segmented__option" aria-pressed={settings.value.naming === value} onClick={() => updateSettings({ naming: value })}>
                {value}
              </button>
            ))}
          </div>
        </div>
        <div class={row}>
          <span class="text-small text-text">{t(locale, "settingsPage.grid")}</span>
          <div class="flex items-center gap-2">
            <div class="segmented">
              {(["s", "m", "l"] as const).map((value) => (
                <button key={value} type="button" class="segmented__option" aria-pressed={settings.value.density === value} onClick={() => updateSettings({ density: value })}>
                  {value.toUpperCase()}
                </button>
              ))}
            </div>
            <label class="flex items-center gap-1.5 text-small text-secondary">
              <input type="checkbox" checked={settings.value.showNames} onChange={(event) => updateSettings({ showNames: (event.target as HTMLInputElement).checked })} class="h-4 w-4 accent-[var(--accent)]" />
              {t(locale, "grid.showNames")}
            </label>
          </div>
        </div>
        <div class={row}>
          <span class="text-small text-text">{t(locale, "settingsPage.panelPosition")}</span>
          <div class="segmented">
            {(["fixed", "overlay"] as PanelPosition[]).map((value) => (
              <button key={value} type="button" class="segmented__option" aria-pressed={settings.value.panel === value} onClick={() => updateSettings({ panel: value })}>
                {t(locale, `settingsPage.${value}`)}
              </button>
            ))}
          </div>
        </div>
        <div class={row}>
          <span class="text-small text-text">{t(locale, "settingsPage.license")}</span>
          <select
            value={settings.value.license}
            onChange={(event) => updateSettings({ license: (event.target as HTMLSelectElement).value as LicenseFilter })}
            class="h-8 rounded-control border border-border-strong bg-bg px-2 text-small text-text focus-ring"
          >
            <option value="all">{t(locale, "settingsPage.all")}</option>
            <option value="free">{t(locale, "settingsPage.free")}</option>
            <option value="attribution">{t(locale, "settingsPage.attribution")}</option>
            <option value="other">{t(locale, "settingsPage.other")}</option>
          </select>
        </div>
      </section>

      <section class={`mt-4 ${section}`}>
        <h2 class="text-h2 text-text">{t(locale, "settingsPage.offline")}</h2>
        <p class={`mt-1 ${label}`}>{t(locale, "settingsPage.offlineHint")}</p>
        <ul class="mt-2 divide-y divide-border">
          {collections.map((collection) => {
            const bytes = offline[collection.prefix];
            const pct = progress[collection.prefix];
            return (
              <li key={collection.prefix} class={`${row} border-b-0`}>
                <span class="min-w-0">
                  <span class="block truncate text-small text-text">{collection.name}</span>
                  <span class="block text-caption text-tertiary">
                    {bytes ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : t(locale, "settingsPage.download")}
                  </span>
                </span>
                {pct !== undefined ? (
                  <span class="h-1.5 w-24 overflow-hidden rounded-pill bg-bg-hover">
                    <span class="block h-full rounded-pill bg-accent transition-[width]" style={{ width: `${pct}%` }} />
                  </span>
                ) : bytes ? (
                  <button type="button" class="rounded-control border border-border px-2 py-1 text-caption text-secondary u-hover hover:text-danger focus-ring" onClick={() => void removeSet(collection.prefix)}>
                    {t(locale, "settingsPage.remove")}
                  </button>
                ) : (
                  <button type="button" class="rounded-control border border-border-strong px-2 py-1 text-caption text-text u-hover hover:bg-bg-hover focus-ring" onClick={() => void downloadSet(collection.prefix)}>
                    {t(locale, "settingsPage.download")}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section class={`mt-4 ${section}`}>
        <h2 class="text-h2 text-text">{t(locale, "settingsPage.data")}</h2>
        <div class="mt-2 flex flex-wrap gap-2">
          <button type="button" class="rounded-control border border-border-strong px-3 py-1.5 text-small text-text u-hover hover:bg-bg-hover focus-ring" onClick={() => void exportData()}>
            {t(locale, "settingsPage.export")}
          </button>
          <label class="inline-flex cursor-pointer items-center rounded-control border border-border-strong px-3 py-1.5 text-small text-text u-hover hover:bg-bg-hover focus-within:outline focus-within:outline-2 focus-within:outline-accent focus-within:outline-offset-2">
            {t(locale, "settingsPage.import")}
            <input type="file" accept="application/json" class="sr-only" onChange={(event) => void importData((event.target as HTMLInputElement).files?.[0])} />
          </label>
          <button type="button" class="rounded-control border border-danger/40 px-3 py-1.5 text-small text-danger u-hover hover:bg-danger/10 focus-ring" onClick={() => void clearAll()}>
            {t(locale, "actions.clearAll")}
          </button>
        </div>
      </section>
    </div>
  );
}
