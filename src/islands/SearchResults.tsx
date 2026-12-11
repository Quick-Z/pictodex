import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ComponentType } from "preact";
import { t, type Locale } from "../lib/i18n";
import { searchIndex } from "../generated/search";
import { collections } from "../generated/collections";
import { loadGlobalIndex, globalSearch, type GlobalHit } from "../lib/search/service";
import { loadIconsByRef } from "../lib/data.client";
import type { ChunkIcon } from "../lib/types";
import { getParam, getParams, setParams, readList } from "../lib/url";
import { pushSearchHistory } from "../lib/store/ui";
import { licenseGroup } from "../lib/license";
import { settings } from "../lib/store/settings";
import { localePath } from "../lib/i18n";

interface Props {
  locale: Locale;
}

type Mode = "all" | "grouped";

export default function SearchResults({ locale }: Props) {
  const [query, setQuery] = useState("");
  const [sets, setSets] = useState<string[]>([]);
  const [mode, setMode] = useState<Mode>("all");
  const [hits, setHits] = useState<GlobalHit[]>([]);
  const [icons, setIcons] = useState<Map<string, ChunkIcon>>(new Map());
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);
  const [drawOpen, setDrawOpen] = useState(false);
  const [DrawPad, setDrawPad] = useState<ComponentType<{ locale: Locale; onClose: () => void }> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(0);

  useEffect(() => {
    const params = getParams(["q", "sets", "view"]);
    setQuery(params.q ?? "");
    setSets(readList(params.sets ?? null));
    setMode(params.view === "grouped" ? "grouped" : "all");
    void loadGlobalIndex(searchIndex.url)
      .then(() => setReady(true))
      .catch(() => setReady(true));
    if (getParam("draw") === "1") openDraw();
  }, []);

  function openDraw() {
    setDrawOpen(true);
    setParams({ draw: "1" });
    if (!DrawPad) {
      void import("./DrawPad").then((module) => setDrawPad(() => module.default));
    }
  }

  function closeDraw() {
    setDrawOpen(false);
    setParams({ draw: null });
  }

  useEffect(() => {
    if (!ready) return;
    const value = query.trim();
    if (!value) {
      setHits([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const id = ++latest.current;
    const handle = setTimeout(() => {
      void globalSearch(value, { prefixes: sets.length ? sets : undefined, limit: 400 })
        .then((results) => {
          if (latest.current !== id) return;
          setHits(results);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }, 60);
    return () => clearTimeout(handle);
  }, [query, sets, ready]);

  useEffect(() => {
    if (hits.length === 0) {
      setIcons(new Map());
      return;
    }
    let cancelled = false;
    void loadIconsByRef(hits.slice(0, 240).map((hit) => ({ prefix: hit.prefix, name: hit.name }))).then(
      (map) => {
        if (!cancelled) setIcons(map);
      },
    );
    return () => {
      cancelled = true;
    };
  }, [hits]);

  function commit(nextQuery: string) {
    setQuery(nextQuery);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setParams({ q: nextQuery || null });
      if (nextQuery.trim()) pushSearchHistory(nextQuery);
    }, 300);
  }

  function toggleSet(prefix: string) {
    const next = sets.includes(prefix) ? sets.filter((item) => item !== prefix) : [...sets, prefix];
    setSets(next);
    setParams({ sets: next.length ? next.join(",") : null });
  }

  function switchMode(next: Mode) {
    setMode(next);
    setParams({ view: next === "grouped" ? "grouped" : null });
  }

  const grouped = useMemo(() => {
    const map = new Map<string, GlobalHit[]>();
    for (const hit of hits) {
      const list = map.get(hit.prefix) ?? [];
      list.push(hit);
      map.set(hit.prefix, list);
    }
    return [...map.entries()];
  }, [hits]);

  const collectionName = (prefix: string) =>
    collections.find((collection) => collection.prefix === prefix)?.name ?? prefix;
  const collectionShort = (prefix: string) =>
    ({ lucide: "Lucide", tabler: "Tabler", mdi: "MDI" })[prefix] ?? prefix;

  const licenseFilter = settings.value.license;
  const visibleSets = collections.filter((collection) => {
    if (licenseFilter === "all") return true;
    return licenseGroup(collection.license) === licenseFilter;
  });

  function highlighted(name: string, ranges: [number, number][]) {
    if (!ranges.length) return name;
    const parts: (string | { text: string })[] = [];
    let cursor = 0;
    for (const [start, end] of ranges) {
      if (start > cursor) parts.push(name.slice(cursor, start));
      parts.push({ text: name.slice(start, end) });
      cursor = end;
    }
    if (cursor < name.length) parts.push(name.slice(cursor));
    return parts.map((part) =>
      typeof part === "string" ? part : <mark class="rounded-sm bg-accent-subtle text-text">{part.text}</mark>,
    );
  }

  function renderHit(hit: GlobalHit) {
    const icon = icons.get(`${hit.prefix}:${hit.name}`);
    return (
      <li key={`${hit.prefix}:${hit.name}`}>
        <a
          href={localePath(locale, `/icons/${hit.prefix}/${hit.name}`)}
          class="flex min-w-0 flex-col items-center gap-1 rounded-cell px-1 py-2 text-center u-hover hover:bg-bg-subtle focus-ring"
          title={`${hit.name} · ${collectionName(hit.prefix)}`}
        >
          <span class="flex h-9 w-9 items-center justify-center rounded-control bg-bg-subtle text-text">
            {icon ? (
              <svg width="22" height="22" viewBox={`0 0 ${icon.width} ${icon.height}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: icon.body }} />
            ) : (
              <span class="h-4 w-4 animate-pulse rounded bg-bg-hover" />
            )}
          </span>
          <span class="block w-full truncate text-caption text-text">{highlighted(hit.name, hit.ranges)}</span>
          <span class="block w-full truncate text-caption text-tertiary">{collectionShort(hit.prefix)}</span>
        </a>
      </li>
    );
  }

  const filterList = (
    <>
      <ul class="mt-2 space-y-1">
        {visibleSets.map((collection) => (
          <li key={collection.prefix}>
            <label class="flex cursor-pointer items-center gap-2 rounded-control px-1.5 py-1 text-small text-secondary u-hover hover:bg-bg-hover">
              <input
                type="checkbox"
                checked={sets.includes(collection.prefix)}
                onChange={() => toggleSet(collection.prefix)}
                class="h-3.5 w-3.5 accent-[var(--accent)]"
              />
              <span class="truncate">{collection.name}</span>
              <span class="ml-auto text-caption text-tertiary">{collection.total.toLocaleString("en-US")}</span>
            </label>
          </li>
        ))}
      </ul>
      {sets.length > 0 && (
        <button
          type="button"
          class="mt-2 rounded-control px-1.5 text-caption text-accent u-hover hover:opacity-80 focus-ring"
          onClick={() => {
            setSets([]);
            setParams({ sets: null });
          }}
        >
          {t(locale, "actions.clearAll")}
        </button>
      )}
    </>
  );

  return (
    <div class="mx-auto max-w-[var(--content-max)] px-4 py-6 pb-24">
      <h1 class="text-h1 text-text">{t(locale, "search.title")}</h1>
      <p class="mt-1 text-small text-secondary">
        {query ? t(locale, "search.results", { n: hits.length }) : t(locale, "search.tryOther")}
      </p>

      <div class="mt-4 flex flex-col gap-2 lg:flex-row lg:items-center">
        <div class="relative flex h-11 min-w-0 flex-1 items-center gap-2 rounded-control border border-border-strong bg-bg-subtle pl-3 pr-2 focus-within:border-accent">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" class="text-tertiary" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>
          <input
            type="search"
            value={query}
            onInput={(event) => commit((event.target as HTMLInputElement).value)}
            placeholder={t(locale, "search.placeholder")}
            aria-label={t(locale, "nav.search")}
            autofocus
            class="min-w-0 flex-1 bg-transparent text-body text-text outline-none placeholder:text-tertiary"
          />
          {loading && <span class="h-1 w-16 overflow-hidden rounded-pill bg-bg-hover"><span class="block h-full w-1/2 animate-pulse rounded-pill bg-accent" /></span>}
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="inline-flex h-8 items-center gap-1.5 rounded-control border border-border-strong px-3 text-small text-text u-hover hover:bg-bg-hover focus-ring"
            onClick={openDraw}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M12 19l7-7 3 3-7 7-3-3z"></path><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"></path><path d="M2 2l7.586 7.586"></path><circle cx="11" cy="11" r="2"></circle></svg>
            {t(locale, "search.draw")}
          </button>
          <div class="segmented" role="group" aria-label="View">
            <button type="button" class="segmented__option" aria-pressed={mode === "all"} onClick={() => switchMode("all")}>{t(locale, "search.flat")}</button>
            <button type="button" class="segmented__option" aria-pressed={mode === "grouped"} onClick={() => switchMode("grouped")}>{t(locale, "search.groupBy")}</button>
          </div>
        </div>
      </div>

      {!ready && (
        <p class="mt-2 text-caption text-tertiary">{t(locale, "search.loadingIndex")}</p>
      )}
      <details class="mt-2 text-caption text-tertiary">
        <summary class="cursor-pointer rounded-control u-hover hover:text-text focus-ring">
          {t(locale, "search.syntax")}
        </summary>
        <p class="pt-1">
          <span class="font-mono">'exact</span> · <span class="font-mono">^prefix</span> · <span class="font-mono">suffix$</span> · <span class="font-mono">!exclude</span> · <span class="font-mono">`a b`</span>
        </p>
      </details>

      <div class="mt-4 grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <aside class="min-w-0">
          <details class="lg:hidden">
            <summary class="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-control border border-border-strong px-3 text-small text-text u-hover hover:bg-bg-hover focus-ring">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"></path></svg>
              {t(locale, "search.filters")}
              {sets.length > 0 && <span class="rounded-pill bg-accent px-1.5 text-caption text-on-accent">{sets.length}</span>}
            </summary>
            <div class="mt-3 rounded-panel border border-border bg-bg-subtle p-3">{filterList}</div>
          </details>
          <div class="hidden lg:block">
            <h2 class="text-small font-semibold text-text">{t(locale, "search.filters")}</h2>
            {filterList}
          </div>
        </aside>

        <div class="min-h-[60vh] min-w-0">
          {hits.length === 0 ? (
            <div class="rounded-panel border border-dashed border-border px-6 py-16 text-center">
              <p class="text-h2 text-text">{query ? t(locale, "search.noResults") : t(locale, "search.title")}</p>
              <p class="mt-1 text-small text-secondary">{t(locale, "search.tryOther")}</p>
            </div>
          ) : mode === "grouped" ? (
            <div class="space-y-6">
              {grouped.map(([prefix, items]) => (
                <section key={prefix}>
                  <div class="flex items-center justify-between">
                    <h2 class="text-small font-semibold text-text">
                      {collectionName(prefix)} <span class="text-caption font-normal text-tertiary">{items.length}</span>
                    </h2>
                    <a href={localePath(locale, `/icons/${prefix}`)} class="rounded-control text-caption text-accent u-hover hover:underline focus-ring">
                      {t(locale, "actions.viewAll")}
                    </a>
                  </div>
                  <ul class="mt-2 grid grid-cols-4 gap-1 sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-10">{items.map(renderHit)}</ul>
                </section>
              ))}
            </div>
          ) : (
            <ul class="grid grid-cols-4 gap-1 sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-10">{hits.map(renderHit)}</ul>
          )}
        </div>
      </div>
    {drawOpen && DrawPad && <DrawPad locale={locale} onClose={closeDraw} />}
    </div>
  );
}
