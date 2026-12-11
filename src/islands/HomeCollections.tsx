import { useMemo, useState } from "preact/hooks";
import { collections, collectionSamples } from "../generated/collections";
import { localePath, t, type Locale } from "../lib/i18n";
import { licenseGroup, licenseLabel } from "../lib/license";
import { settings, updateSettings } from "../lib/store/settings";
import { favoriteCollections, hydrateFavorites } from "../lib/store/favorites";
import type { CollectionSummary, StyleFlag } from "../lib/types";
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
  const [styles, setStyles] = useState<string[]>([]);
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
  const allStyles = useMemo(
    () => [...new Set(collections.flatMap((collection) => collection.styles))],
    [],
  );

  const filtered = useMemo(() => {
    const rank = new Map([["lucide", 0], ["tabler", 1], ["mdi", 2]]);
    const result = collections.filter((collection) => {
      if (license !== "all" && licenseGroup(collection.license) !== license) return false;
      if (categories.length && !categories.includes(collection.category)) return false;
      if (styles.length && !styles.some((style) => collection.styles.includes(style as StyleFlag))) return false;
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
  }, [query, categories, license, sort, styles]);

  const recentCollections = recent
    .map((prefix) => collections.find((collection) => collection.prefix === prefix))
    .filter((value): value is CollectionSummary => Boolean(value));
  const favCollections = favs
    .map((prefix) => collections.find((collection) => collection.prefix === prefix))
    .filter((value): value is CollectionSummary => Boolean(value));

  function card(collection: CollectionSummary) {
    const group = licenseGroup(collection.license);
    const licenseText = licenseLabel(collection.license);
    return (
      <li key={collection.prefix}>
        <article class="group relative flex flex-col rounded-cell border border-border bg-bg u-hover hover:bg-bg-subtle">
          <div class="flex items-start justify-between gap-2 p-4 pb-3">
            <div class="min-w-0">
              <h3 class="truncate text-h2 text-text">
                <a
                  href={localePath(locale, `/icons/${collection.prefix}`)}
                  class="rounded-control after:absolute after:inset-0 after:content-[''] focus-ring"
                >
                  {collection.name}
                </a>
              </h3>
              <p class="mt-0.5 truncate text-small text-secondary">
                {t(locale, "collection.author", { author: collection.author.name })}
                <span class="text-tertiary"> · {collection.prefix}</span>
              </p>
            </div>
            <span
              class={`shrink-0 rounded-pill border px-2 py-0.5 text-caption ${group === "attribution" ? "border-warning/40 text-warning" : "border-border text-tertiary"}`}
              title={collection.license.url}
            >
              {licenseText}
            </span>
          </div>
          <div class="mx-4 flex items-center gap-3 rounded-cell border border-border/60 bg-bg-subtle px-3 py-3">
            {(collectionSamples[collection.prefix] ?? []).map((sample) => (
              <span key={sample.name} class="inline-flex text-text" title={sample.name}>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="24"
                  height="24"
                  viewBox={`0 0 ${collection.height} ${collection.height}`}
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: sample.body }}
                />
              </span>
            ))}
          </div>
          <div class="mt-3 flex items-center gap-3 px-4 pb-4 text-caption text-tertiary">
            <span>{t(locale, "collection.icons", { n: collection.total.toLocaleString("en-US") })}</span>
            <span aria-hidden="true">·</span>
            <span>{collection.height}px</span>
            {collection.category && (
              <>
                <span aria-hidden="true">·</span>
                <span class="truncate">{collection.category}</span>
              </>
            )}
          </div>
        </article>
      </li>
    );
  }

  return (
    <div>
      <div class="flex flex-col gap-3 pb-4">
        <div class="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onInput={(event) => setQuery((event.target as HTMLInputElement).value)}
            placeholder={locale === "zh" ? "筛选图标集名称、前缀、作者…" : "Filter sets by name, prefix or author…"}
            aria-label={t(locale, "home.placeholder")}
            class="h-10 min-w-0 flex-1 rounded-control border border-border-strong bg-bg-subtle px-3 text-body text-text outline-none placeholder:text-tertiary focus:border-accent"
          />
          <select
            value={license}
            onChange={(event) => {
              const value = (event.target as HTMLSelectElement).value as typeof license;
              setLicense(value);
              updateSettings({ license: value });
            }}
            class="h-10 rounded-control border border-border-strong bg-bg px-2 text-small text-text focus-ring"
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
            class="h-10 rounded-control border border-border-strong bg-bg px-2 text-small text-text focus-ring"
            aria-label="Sort"
          >
            <option value="recommended">{locale === "zh" ? "推荐" : "Recommended"}</option>
            <option value="name">{locale === "zh" ? "名称" : "Name"}</option>
            <option value="count">{locale === "zh" ? "图标数量" : "Icon count"}</option>
            <option value="updated">{locale === "zh" ? "最近更新" : "Recently updated"}</option>
          </select>
        </div>
        <div class="flex flex-wrap gap-1.5">
          {allStyles.map((style) => (
            <button
              key={style}
              type="button"
              class="chip u-hover focus-ring"
              aria-pressed={styles.includes(style)}
              onClick={() =>
                setStyles((current) =>
                  current.includes(style)
                    ? current.filter((value) => value !== style)
                    : [...current, style],
                )
              }
            >
              {style}
            </button>
          ))}
        </div>
        {allCategories.length > 0 && (
          <div class="flex flex-wrap gap-1.5">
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
      </div>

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
        <ul class="grid grid-cols-1 gap-4 pb-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map(card)}
        </ul>
      )}
    </div>
  );
}
