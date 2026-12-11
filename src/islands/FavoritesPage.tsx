import { useEffect, useMemo, useState } from "preact/hooks";
import { t, type Locale } from "../lib/i18n";
import {
  favoriteCollections,
  favoriteIcons,
  hydrateFavorites,
  recentCopied,
  toggleFavorite,
  toggleFavoriteCollection,
} from "../lib/store/favorites";
import { parseRef } from "../lib/store/bag";
import { loadIconsByRef } from "../lib/data.client";
import type { ChunkIcon } from "../lib/types";
import { collections } from "../generated/collections";
import { withBase } from "../lib/base";

interface Props {
  locale: Locale;
}

type Tab = "icons" | "sets" | "recent";

export default function FavoritesPage({ locale }: Props) {
  const [tab, setTab] = useState<Tab>("icons");
  const [icons, setIcons] = useState<Map<string, ChunkIcon>>(new Map());

  useEffect(() => {
    void hydrateFavorites();
  }, []);

  const refs = useMemo(
    () =>
      [...new Set([...favoriteIcons.value, ...(tab === "recent" ? recentCopied.value : [])])],
    [favoriteIcons.value.length, recentCopied.value.length, tab],
  );

  useEffect(() => {
    if (refs.length === 0) return;
    let cancelled = false;
    void loadIconsByRef(refs.slice(0, 200).map(parseRef)).then((map) => {
      if (!cancelled) setIcons(map);
    });
    return () => {
      cancelled = true;
    };
  }, [refs.length]);

  const source = tab === "recent" ? recentCopied.value : favoriteIcons.value;
  const grouped = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const ref of source) {
      const { prefix, name } = parseRef(ref);
      const list = map.get(prefix) ?? [];
      list.push(name);
      map.set(prefix, list);
    }
    return [...map.entries()];
  }, [source.join(",")]);

  const tabs: [Tab, string][] = [
    ["icons", t(locale, "favorites.icons")],
    ["sets", t(locale, "favorites.sets")],
    ["recent", t(locale, "favorites.recent")],
  ];

  return (
    <div class="mx-auto max-w-[var(--content-max)] px-4 py-8 pb-24">
      <h1 class="text-h1 text-text">{t(locale, "favorites.title")}</h1>
      <div class="segmented mt-4">
        {tabs.map(([value, label]) => (
          <button key={value} type="button" class="segmented__option" aria-pressed={tab === value} onClick={() => setTab(value)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "sets" ? (
        favoriteCollections.value.length === 0 ? (
          <p class="mt-10 text-center text-body text-secondary">{t(locale, "favorites.empty")}</p>
        ) : (
          <ul class="mt-6 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {favoriteCollections.value.map((prefix) => {
              const collection = collections.find((item) => item.prefix === prefix);
              return (
                <li key={prefix} class="flex items-center justify-between gap-2 rounded-cell border border-border p-3">
                  <a href={withBase(locale === "zh" ? `/zh/icons/${prefix}` : `/icons/${prefix}`)} class="rounded-control text-body text-text u-hover hover:text-accent focus-ring">
                    {collection?.name ?? prefix}
                  </a>
                  <button type="button" class="rounded-control text-caption text-tertiary u-hover hover:text-danger focus-ring" onClick={() => toggleFavoriteCollection(prefix)}>
                    {t(locale, "bag.remove")}
                  </button>
                </li>
              );
            })}
          </ul>
        )
      ) : source.length === 0 ? (
        <div class="mt-10 rounded-panel border border-dashed border-border px-6 py-16 text-center">
          <p class="text-h2 text-text">{t(locale, "favorites.empty")}</p>
          <p class="mt-1 text-small text-secondary">{t(locale, "favorites.emptyHint")}</p>
        </div>
      ) : (
        <div class="mt-6 space-y-8">
          {grouped.map(([prefix, names]) => {
            const collection = collections.find((item) => item.prefix === prefix);
            return (
              <section key={prefix}>
                <h2 class="text-h2 text-text">
                  <a href={withBase(locale === "zh" ? `/zh/icons/${prefix}` : `/icons/${prefix}`)} class="rounded-control u-hover hover:text-accent focus-ring">
                    {collection?.name ?? prefix}
                  </a>{" "}
                  <span class="text-caption font-normal text-tertiary">{names.length}</span>
                </h2>
                <ul class="mt-2 grid grid-cols-4 gap-1 sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-12">
                  {names.map((name) => {
                    const icon = icons.get(`${prefix}:${name}`);
                    return (
                      <li key={name} class="group relative">
                        <a
                          href={withBase(locale === "zh" ? `/zh/icons/${prefix}/${name}` : `/icons/${prefix}/${name}`)}
                          class="icon-tile u-hover focus-ring !h-[76px] !w-full flex-col gap-1"
                          data-named="true"
                          title={name}
                        >
                          {icon ? (
                            <svg width="24" height="24" viewBox={`0 0 ${icon.width} ${icon.height}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: icon.body }} />
                          ) : (
                            <span class="h-6 w-6 animate-pulse rounded bg-bg-hover" />
                          )}
                          <span class="icon-tile__name">{name}</span>
                        </a>
                        {tab === "icons" && (
                          <button
                            type="button"
                            class="absolute right-1 top-1 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-bg text-caption text-secondary opacity-0 u-hover hover:text-danger group-hover:opacity-100 group-focus-within:opacity-100 focus:opacity-100 focus-ring"
                            aria-label={t(locale, "bag.remove")}
                            onClick={() => toggleFavorite(prefix, name)}
                          >
                            ×
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
