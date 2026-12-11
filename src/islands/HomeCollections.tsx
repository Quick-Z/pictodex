import { useMemo, useState } from "preact/hooks";
import { collections, collectionSamples } from "../generated/collections";
import { localePath, t, type Locale } from "../lib/i18n";
import { licenseGroup, licenseLabel } from "../lib/license";
import { settings, updateSettings } from "../lib/store/settings";
import { favoriteCollections, hydrateFavorites } from "../lib/store/favorites";
import type { CollectionSummary } from "../lib/types";
import { useEffect } from "preact/hooks";

interface Props {
  locale: Locale;
}

const RECENT_KEY = "pictodex:recent-collections";

function readRecent(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === "string").slice(0, 8) : [];
  } catch {
    return [];
  }
}

export default function HomeCollections({ locale }: Props) {
  const [query, setQuery] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [license, setLicense] = useState(settings.value.license);
  const [sort, setSort] = useState<"recommended" | "name" | "count" | "updated">("recommended");
  const [recent, setRecent] = useState<string[]>([]);
  const [favs, setFavs] = useState<string[]>([]);

  useEffect(() => {
    setRecent(readRecent());
    void hydrateFavorites().then(() => setFavs([...favoriteCollections.value]));
  }, []);

  const allCategories = useMemo(
    () => [...new Set(collections.map((c) => c.category).filter(Boolean))],
    [],
  );
  const filtered = useMemo(() => {
    const rank = new Map([["lucide", 0], ["tabler", 1], ["mdi", 2]]);
    const result = collections.filter((collection) => {
      if (license !== "all" && licenseGroup(collection.license) !== license) return false;
      if (categories.length && !categories.includes(collection.category)) return false;
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        collection.name.toLowerCase().includes(q) ||
        collection.prefix.includes(q) ||
        collection.author.name.toLowerCase().includes(q)
      );
    });
    switch (sort) {
      case "name":
        return result.sort((a, b) => a.name.localeCompare(b.name));
      case "count":
        return result.sort((a, b) => b.total - a.total);
      case "updated":
        return result.sort((a, b) => b.lastModified - a.lastModified);
      default:
        return result.sort(
          (a, b) => (rank.get(a.prefix) ?? 99) - (rank.get(b.prefix) ?? 99) || a.name.localeCompare(b.name),
        );
    }
  }, [query, categories, license, sort]);

  const recentCollections = recent
    .map((prefix) => collections.find((collection) => collection.prefix === prefix))
    .filter((value): value is CollectionSummary => Boolean(value));
  const favCollections = favs
    .map((prefix) => collections.find((collection) => collection.prefix === prefix))
    .filter((value): value is CollectionSummary => Boolean(value));

  const grouped = useMemo(() => {
    const map = new Map<string, CollectionSummary[]>();
    for (const collection of filtered) {
      const key = collection.category || (locale === "zh" ? "其他" : "Other");
      const list = map.get(key) ?? [];
      list.push(collection);
      map.set(key, list);
    }
    return [...map.entries()];
  }, [filtered, locale]);

  function card(collection: CollectionSummary) {
    const group = licenseGroup(collection.license);
    const licenseText = licenseLabel(collection.license);
    const samples = collectionSamples[collection.prefix] ?? [];
    return (
      <li key={collection.prefix}>
        <article class="group relative flex h-full flex-col gap-4 rounded-panel border border-border bg-bg p-4 u-hover hover:border-border-strong hover:bg-bg-subtle">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <h3 class="truncate text-h2 text-text">
                <a
                  href={localePath(locale, `/icons/${collection.prefix}`)}
                  class="rounded-control after:absolute after:inset-0 after:content-[''] focus-ring"
                >
                  {collection.name}
                </a>
              </h3>
              <p class="mt-0.5 truncate text-caption text-tertiary">
                {collection.author.name} · {licenseText}
              </p>
            </div>
            <div class="grid shrink-0 grid-cols-3 gap-1">
              {samples.slice(0, 6).map((sample) => (
                <span key={sample.name} class="flex h-8 w-8 items-center justify-center rounded-control bg-bg-subtle text-text" title={sample.name}>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20"
                    height="20"
                    viewBox={`0 0 ${collection.height} ${collection.height}`}
                    aria-hidden="true"
                    dangerouslySetInnerHTML={{ __html: sample.body }}
                  />
                </span>
              ))}
            </div>
          </div>
          <div class="mt-auto flex items-center gap-2 text-caption text-tertiary">
            <span>{t(locale, "collection.icons", { n: collection.total.toLocaleString("en-US") })}</span>
            <span aria-hidden="true">·</span>
            <span>{collection.height}px</span>
            {group === "attribution" && (
              <span class="rounded-pill border border-warning/40 px-1.5 text-warning">{licenseText}</span>
            )}
            <span class="ml-auto text-tertiary transition-transform group-hover:translate-x-0.5">→</span>
          </div>
        </article>
      </li>
    );
  }

  return (
    <div>
      {collections.length > 4 && (
      <div class="flex flex-wrap items-center justify-end gap-2 pb-4">
        <div class="relative flex h-8 w-full min-w-[180px] max-w-[240px] items-center gap-2 rounded-control border border-border-strong bg-bg-subtle pl-2.5 pr-2 focus-within:border-accent">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" class="text-tertiary" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>
          <input
            type="search"
            value={query}
            onInput={(event) => setQuery((event.target as HTMLInputElement).value)}
            placeholder={locale === "zh" ? "筛选图标集…" : "Filter sets…"}
            aria-label={t(locale, "home.placeholder")}
            class="min-w-0 flex-1 bg-transparent text-small text-text outline-none placeholder:text-tertiary"
          />
        </div>
        <select
          value={license}
          onChange={(event) => {
            const value = (event.target as HTMLSelectElement).value as typeof license;
            setLicense(value);
            updateSettings({ license: value });
          }}
          class="h-8 rounded-control border border-border-strong bg-bg px-2 text-caption text-text focus-ring"
          aria-label={t(locale, "settingsPage.license")}
        >
          <option value="all">{t(locale, "settingsPage.all")}</option>
          <option value="free">{t(locale, "settingsPage.free")}</option>
          <option value="attribution">{t(locale, "settingsPage.attribution")}</option>
          <option value="other">{t(locale, "settingsPage.other")}</option>
        </select>
        <select
          value={sort}
          onChange={(event) => setSort((event.target as HTMLSelectElement).value as typeof sort)}
          class="h-8 rounded-control border border-border-strong bg-bg px-2 text-caption text-text focus-ring"
          aria-label="Sort"
        >
          <option value="recommended">{locale === "zh" ? "推荐" : "Recommended"}</option>
          <option value="name">{locale === "zh" ? "名称" : "Name"}</option>
          <option value="count">{locale === "zh" ? "图标数量" : "Icon count"}</option>
          <option value="updated">{locale === "zh" ? "最近更新" : "Recently updated"}</option>
        </select>
      </div>
      )}

      {collections.length > 4 && allCategories.length > 1 && (
        <div class="flex flex-wrap gap-1.5 pb-4">
          <button
            type="button"
            class="chip u-hover focus-ring"
            aria-pressed={categories.length === 0}
            onClick={() => setCategories([])}
          >
            {locale === "zh" ? "全部" : "All"}
          </button>
          {allCategories.map((category) => (
            <button
              key={category}
              type="button"
              class="chip u-hover focus-ring"
              aria-pressed={categories.includes(category)}
              onClick={() =>
                setCategories((current) =>
                  current.includes(category)
                    ? current.filter((value) => value !== category)
                    : [...current, category],
                )
              }
            >
              {category}
            </button>
          ))}
        </div>
      )}

      {recentCollections.length > 0 && (
        <section class="mb-6">
          <h2 class="text-small font-semibold text-text">{locale === "zh" ? "最近访问" : "Recently visited"}</h2>
          <ul class="mt-2 flex flex-wrap gap-2">
            {recentCollections.map((collection) => (
              <li key={collection.prefix}>
                <a
                  href={localePath(locale, `/icons/${collection.prefix}`)}
                  class="inline-flex h-8 items-center rounded-control border border-border px-2.5 text-small text-secondary u-hover hover:bg-bg-hover focus-ring"
                >
                  {collection.name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {favCollections.length > 0 && (
        <section class="mb-6">
          <h2 class="text-small font-semibold text-text">{t(locale, "favorites.sets")}</h2>
          <ul class="mt-2 flex flex-wrap gap-2">
            {favCollections.map((collection) => (
              <li key={collection.prefix}>
                <a
                  href={localePath(locale, `/icons/${collection.prefix}`)}
                  class="inline-flex h-8 items-center gap-1 rounded-control border border-border px-2.5 text-small text-secondary u-hover hover:bg-bg-hover focus-ring"
                >
                  ★ {collection.name}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {filtered.length === 0 ? (
        <p class="py-12 text-center text-body text-secondary">{t(locale, "home.empty")}</p>
      ) : (
        <div class="space-y-8">
          {grouped.map(([category, list]) => (
            <section key={category}>
              <div class="flex items-baseline gap-2 pb-2">
                <h2 class="text-h2 text-text">{category}</h2>
                <span class="text-caption text-tertiary">{list.length}</span>
              </div>
              <ul class="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {list.map(card)}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
