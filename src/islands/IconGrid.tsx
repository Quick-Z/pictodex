import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { ChunkIcon, CollectionMeta } from "../lib/types";
import { loadAllIcons } from "../lib/data.client";
import { localePath, t, type Locale } from "../lib/i18n";
import { categoryLabel, variantLabel } from "../lib/categories";
import { copyIcon, downloadSvg } from "../lib/actions";
import { settings, updateSettings } from "../lib/store/settings";
import { showToast } from "../lib/store/ui";
import { inBag, toggleBag, addMany, iconRef } from "../lib/store/bag";
import { toggleFavorite } from "../lib/store/favorites";
import {
  activeIcon,
  openPanel,
  rememberIcons,
  resultOrder,
} from "../lib/store/selection";
import { getParam, readList, setParams } from "../lib/url";
import { searchIcons } from "../lib/search/engine";
import { loadGlobalIndex, globalSearch } from "../lib/search/service";
import { searchIndex } from "../generated/search";
import GraphView from "./GraphView";

interface Props {
  locale: Locale;
  prefix: string;
  meta: CollectionMeta;
  initialIcons: ChunkIcon[];
  page: number;
  pageCount: number;
  basePath: string;
  autoLoad?: boolean;
  initialCats?: string[];
  initialVariant?: string;
}

const DENSITY = {
  s: { cell: 56, icon: 22, named: 76 },
  m: { cell: 72, icon: 28, named: 92 },
  l: { cell: 96, icon: 36, named: 116 },
} as const;

const GAP = 8;
const OVERSCAN_ROWS = 2;

const VARIANTS = ["outline", "filled", "duotone", "solid", "round", "sharp"];

function iconText(icon: ChunkIcon): string {
  return `${icon.name.replace(/[-_]+/g, " ")} ${icon.categories.join(" ")}`.toLowerCase();
}

export default function IconGrid(props: Props) {
  const { locale, prefix, meta, initialIcons, basePath, page } = props;
  const [icons, setIcons] = useState<ChunkIcon[]>(initialIcons);
  const [query, setQuery] = useState("");
  const [cats, setCats] = useState<string[]>([]);
  const [variant, setVariant] = useState("");
  const [color, setColor] = useState("");
  const [loading, setLoading] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [cursor, setCursor] = useState(0);
  const [crossSets, setCrossSets] = useState<{ prefix: string; count: number }[]>([]);
  const [graphOpen, setGraphOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [columns, setColumns] = useState(6);
  const [scrollY, setScrollY] = useState(0);
  const [viewportH, setViewportH] = useState(900);

  const gridRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<number | null>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suppressClick = useRef(false);
  const queryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const density = settings.value.density;
  const showNames = settings.value.showNames;
  const metrics = DENSITY[density];
  const rowHeight = showNames ? metrics.named : metrics.cell;

  // ── initial URL state ────────────────────────────────────────────────
  useEffect(() => {
    setQuery(getParam("q") ?? "");
    setCats(props.initialCats ?? readList(getParam("cat")));
    setVariant(props.initialVariant ?? getParam("variant") ?? "");
    setColor(getParam("color") ?? "");
    const size = getParam("size");
    if (size === "s" || size === "m" || size === "l") {
      updateSettings({ density: size });
    }
    if (getParam("names") === "1") updateSettings({ showNames: true });
    if (getParam("all") === "1") setShowAll(true);
    if (getParam("view") === "graph") setGraphOpen(true);
    rememberIcons(prefix, initialIcons);
    if (props.autoLoad !== false && initialIcons.length < meta.total) {
      setLoading(true);
      void loadAllIcons(prefix, (chunk) => {
        setIcons((current) => mergeIcons(current, chunk));
        rememberIcons(prefix, chunk);
      })
        .then(() => setLoading(false))
        .catch(() => {
          setLoading(false);
          showToast(t(locale, "grid.loadFailed"), {
            actionLabel: t(locale, "actions.retry"),
            onAction: () => window.location.reload(),
          });
        });
    }
  }, [prefix]);

  // ── scroll & resize ──────────────────────────────────────────────────
  useEffect(() => {
    const onScroll = () => setScrollY(window.scrollY);
    const onResize = () => {
      setViewportH(window.innerHeight);
      measure();
    };
    function measure() {
      const element = gridRef.current;
      if (!element) return;
      const width = element.clientWidth;
      const cell = metrics.cell + GAP;
      setColumns(Math.max(1, Math.floor((width + GAP) / cell)));
    }
    measure();
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, [density, showNames, icons.length]);

  useEffect(() => {
    const element = gridRef.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      const cell = metrics.cell + GAP;
      setColumns(Math.max(1, Math.floor((element.clientWidth + GAP) / cell)));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [density, showNames]);

  // ── filtering ────────────────────────────────────────────────────────
  const filtered = useMemo(() => {
    let pool = icons;
    if (cats.length) {
      pool = pool.filter((icon) => icon.categories.some((cat) => cats.includes(cat)));
    }
    if (variant) {
      pool = pool.filter(
        (icon) =>
          icon.name.includes(`-${variant}`) ||
          (variant === "outline" && !/-(filled|solid|fill)$/.test(icon.name)),
      );
    }
    if (!query.trim()) return pool;
    return searchIcons(
      pool.map((icon) => ({ prefix, name: icon.name, text: iconText(icon) })),
      query,
      { limit: 5000 },
    ).map((result) => pool.find((icon) => icon.name === result.icon.name)!);
  }, [icons, cats, variant, query, prefix]);

  useEffect(() => {
    resultOrder.value = filtered.map((icon) => iconRef(prefix, icon.name));
    if (cursor >= filtered.length) setCursor(Math.max(0, filtered.length - 1));
  }, [filtered.length, prefix]);

  // Reset to the top of the grid when filters change (not for query typing).
  useEffect(() => {
    const element = gridRef.current;
    if (!element) return;
    const top = element.getBoundingClientRect().top + window.scrollY - 96;
    if (window.scrollY > top) window.scrollTo({ top });
  }, [cats.join(","), variant]);

  // ── cross-set suggestions when empty ─────────────────────────────────
  useEffect(() => {
    if (filtered.length > 0 || !query.trim()) {
      setCrossSets([]);
      return;
    }
    let cancelled = false;
    loadGlobalIndex(searchIndex.url)
      .then(async () => {
        const hits = await globalSearch(query, { limit: 300 });
        const counts = new Map<string, number>();
        for (const hit of hits) {
          if (hit.prefix === prefix) continue;
          counts.set(hit.prefix, (counts.get(hit.prefix) ?? 0) + 1);
        }
        if (!cancelled) {
          setCrossSets(
            [...counts.entries()]
              .map(([key, count]) => ({ prefix: key, count }))
              .sort((a, b) => b.count - a.count)
              .slice(0, 3),
          );
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [filtered.length, query, prefix]);

  // ── URL writes ───────────────────────────────────────────────────────
  function commitQuery(value: string) {
    setQuery(value);
    if (queryTimer.current) clearTimeout(queryTimer.current);
    queryTimer.current = setTimeout(() => {
      setParams({ q: value || null });
    }, 300);
  }

  function toggleCat(slug: string) {
    const next = cats.includes(slug) ? cats.filter((c) => c !== slug) : [...cats, slug];
    setCats(next);
    setParams({ cat: next.length ? next.join(",") : null });
    if (next.length === 0 && typeof window !== "undefined" && window.location.pathname.includes("/category/")) {
      window.location.href = basePath;
    }
  }

  function pickVariant(value: string) {
    const next = value === variant ? "" : value;
    setVariant(next);
    setParams({ variant: next || null });
  }

  function resetFilters() {
    setCats([]);
    setVariant("");
    setParams({ cat: null, variant: null });
    if (typeof window !== "undefined" && window.location.pathname.includes("/category/")) {
      window.location.href = basePath;
    }
  }

  function setDensity(value: "s" | "m" | "l") {
    updateSettings({ density: value });
    setParams({ size: value === "m" ? null : value });
  }

  function toggleNames() {
    updateSettings({ showNames: !showNames });
    setParams({ names: showNames ? null : "1" });
  }

  function setPreviewColor(value: string) {
    setColor(value);
    setParams({ color: value || null });
  }

  // ── actions ──────────────────────────────────────────────────────────
  function iconAt(index: number): ChunkIcon | undefined {
    return filtered[index];
  }

  function open(index: number) {
    const icon = iconAt(index);
    if (!icon) return;
    setCursor(index);
    openPanel(prefix, icon.name);
  }

  function copy(index: number) {
    const icon = iconAt(index);
    if (icon) void copyIcon({ ...icon, prefix });
  }

  function toggleBagAt(index: number) {
    const icon = iconAt(index);
    if (!icon) return;
    const added = toggleBag(prefix, icon.name);
    showToast(
      added
        ? `${t(locale, "actions.addToBag")} · ${icon.name}`
        : `${t(locale, "actions.removeFromBag")} · ${icon.name}`,
    );
  }

  function favoriteAt(index: number) {
    const icon = iconAt(index);
    if (!icon) return;
    const added = toggleFavorite(prefix, icon.name);
    showToast(added ? `★ ${icon.name}` : `☆ ${icon.name}`);
  }

  function downloadAt(index: number) {
    const icon = iconAt(index);
    if (icon) downloadSvg({ ...icon, prefix });
  }

  function onTileClick(index: number, event: MouseEvent) {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    if (event.shiftKey && anchorRef.current !== null) {
      const from = Math.min(anchorRef.current, index);
      const to = Math.max(anchorRef.current, index);
      addMany(filtered.slice(from, to + 1).map((icon) => iconRef(prefix, icon.name)));
      showToast(`${to - from + 1} ${t(locale, "nav.bag")}`);
      return;
    }
    anchorRef.current = index;
    open(index);
    if (!event.shiftKey) anchorRef.current = index;
  }

  function onTileDblClick(index: number) {
    copy(index);
  }

  function onPointerDown(index: number) {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    pressTimer.current = setTimeout(() => {
      suppressClick.current = true;
      toggleBagAt(index);
      if ("vibrate" in navigator) navigator.vibrate?.(10);
    }, 500);
  }

  function onPointerUp() {
    if (pressTimer.current) {
      clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  }

  function onKeyDown(event: KeyboardEvent) {
    const target = event.target as HTMLElement;
    if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
    const total = filtered.length;
    if (total === 0) return;
    const cols = Math.max(1, columns);
    let next = cursor;
    switch (event.key) {
      case "ArrowRight":
        next = Math.min(total - 1, cursor + 1);
        break;
      case "ArrowLeft":
        next = Math.max(0, cursor - 1);
        break;
      case "ArrowDown":
        next = Math.min(total - 1, cursor + cols);
        break;
      case "ArrowUp":
        next = Math.max(0, cursor - cols);
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = total - 1;
        break;
      case "Enter":
        event.preventDefault();
        open(cursor);
        return;
      case "Escape":
        return;
      default:
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        if (event.key === "c" || event.key === "C") {
          event.preventDefault();
          if (event.shiftKey) {
            const icon = iconAt(cursor);
            if (icon) {
              void navigator.clipboard.writeText(`${prefix}:${icon.name}`);
              showToast(`${prefix}:${icon.name}`);
            }
          } else {
            copy(cursor);
          }
          return;
        }
        if (event.key === "b" || event.key === "B") {
          event.preventDefault();
          toggleBagAt(cursor);
          return;
        }
        if (event.key === "f" || event.key === "F") {
          event.preventDefault();
          favoriteAt(cursor);
          return;
        }
        if (event.key === "d" || event.key === "D") {
          event.preventDefault();
          downloadAt(cursor);
          return;
        }
        return;
    }
    event.preventDefault();
    setCursor(next);
    scrollToIndex(next);
  }

  function scrollToIndex(index: number) {
    const element = gridRef.current;
    if (!element) return;
    const row = Math.floor(index / Math.max(1, columns));
    const elementTop = element.getBoundingClientRect().top + window.scrollY;
    const targetTop = elementTop + row * (rowHeight + GAP);
    const targetBottom = targetTop + rowHeight;
    const viewTop = window.scrollY;
    const viewBottom = viewTop + window.innerHeight;
    if (targetTop < viewTop + 80) window.scrollTo({ top: targetTop - 120 });
    else if (targetBottom > viewBottom) window.scrollTo({ top: targetBottom - window.innerHeight + 120 });
  }

  // ── virtualisation ───────────────────────────────────────────────────
  const virtual = filtered.length > 300;
  const gridTop =
    typeof window !== "undefined" && gridRef.current
      ? gridRef.current.getBoundingClientRect().top + window.scrollY
      : 0;
  const rows = Math.ceil(filtered.length / Math.max(1, columns));
  let startRow = 0;
  let endRow = rows;
  if (virtual) {
    const relative = scrollY - gridTop;
    startRow = Math.max(0, Math.floor(relative / (rowHeight + GAP)) - OVERSCAN_ROWS);
    endRow = Math.min(
      rows,
      Math.ceil((relative + viewportH) / (rowHeight + GAP)) + OVERSCAN_ROWS,
    );
  }
  const startIndex = startRow * columns;
  const endIndex = Math.min(filtered.length, endRow * columns);
  const visible = filtered.slice(startIndex, endIndex);

  const availableVariants = VARIANTS.filter((value) =>
    icons.some((icon) => icon.name.includes(`-${value}`)),
  );
  const activeName = activeIcon.value?.prefix === prefix ? activeIcon.value?.name : null;

  // ── render ───────────────────────────────────────────────────────────
  return (
    <div class="mx-auto max-w-[var(--content-max)] px-4 pb-24">
      <div class="lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8">
        <aside class="hidden lg:block">
          <div class="sticky top-[calc(var(--topbar-height)+20px)] max-h-[calc(100dvh-96px)] overflow-y-auto pb-6">
            <div class="flex items-center justify-between">
              <h2 class="text-caption font-semibold uppercase tracking-wide text-tertiary">
                {locale === "zh" ? "分类" : "Categories"}
              </h2>
              {(cats.length > 0 || variant) && (
                <button
                  type="button"
                  class="rounded-control text-caption text-accent u-hover hover:opacity-80 focus-ring"
                  onClick={resetFilters}
                >
                  {t(locale, "actions.clearAll")}
                </button>
              )}
            </div>
            <ul class="mt-2 max-h-[38vh] space-y-0.5 overflow-y-auto pr-1">
              <li>
                <button
                  type="button"
                  class={[
                    "flex w-full items-center justify-between rounded-control px-2 py-1.5 text-left text-small u-hover focus-ring",
                    cats.length === 0 && !variant ? "bg-accent-subtle text-accent" : "text-secondary hover:bg-bg-hover",
                  ].join(" ")}
                  aria-pressed={cats.length === 0 && !variant}
                  onClick={resetFilters}
                >
                  <span>{locale === "zh" ? "全部" : "All"}</span>
                  <span class="text-caption text-tertiary">{meta.total.toLocaleString("en-US")}</span>
                </button>
              </li>
              {meta.categories.map((category) => (
                <li>
                  <a
                    href={`${basePath}/category/${category.slug}`}
                    class={[
                      "flex w-full items-center justify-between rounded-control px-2 py-1.5 text-left text-small u-hover focus-ring",
                      cats.includes(category.slug) ? "bg-accent-subtle text-accent" : "text-secondary hover:bg-bg-hover",
                    ].join(" ")}
                    aria-current={cats.includes(category.slug) ? "true" : undefined}
                    onClick={(event) => {
                      if (event.metaKey || event.ctrlKey) return;
                      event.preventDefault();
                      toggleCat(category.slug);
                    }}
                  >
                    <span class="truncate">{categoryLabel(category.slug, locale)}</span>
                    <span class="text-caption text-tertiary">{category.count}</span>
                  </a>
                </li>
              ))}
            </ul>

            {availableVariants.length > 0 && (
              <div class="mt-5 border-t border-border pt-4">
                <h2 class="text-caption font-semibold uppercase tracking-wide text-tertiary">
                  {locale === "zh" ? "样式" : "Style"}
                </h2>
                <div class="mt-2 flex flex-wrap gap-1.5">
                  {availableVariants.map((value) => (
                    <button
                      key={value}
                      type="button"
                      class="chip u-hover focus-ring"
                      aria-pressed={variant === value}
                      onClick={() => pickVariant(value)}
                    >
                      {variantLabel(value, locale)}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div class="mt-5 space-y-3 border-t border-border pt-4">
              <h2 class="text-caption font-semibold uppercase tracking-wide text-tertiary">
                {locale === "zh" ? "显示" : "Display"}
              </h2>
              <div class="flex items-center justify-between gap-2">
                <span class="text-caption text-tertiary">{locale === "zh" ? "密度" : "Density"}</span>
                <div class="segmented" role="group" aria-label={t(locale, "grid.density")}>
                  {(["s", "m", "l"] as const).map((size) => (
                    <button
                      key={size}
                      type="button"
                      class="segmented__option u-hover"
                      aria-pressed={density === size}
                      onClick={() => setDensity(size)}
                    >
                      {size.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                class="flex w-full items-center justify-between rounded-control py-1 text-small text-secondary u-hover hover:text-text focus-ring"
                aria-pressed={showNames}
                onClick={toggleNames}
              >
                <span>{t(locale, "grid.showNames")}</span>
                <span class={["h-4 w-7 rounded-pill border transition-colors", showNames ? "border-accent bg-accent" : "border-border-strong bg-bg-hover"].join(" ")}>
                  <span class={["block h-3 w-3 translate-y-[1px] rounded-full bg-bg transition-transform", showNames ? "translate-x-[13px]" : "translate-x-[1px]"].join(" ")} />
                </span>
              </button>
              <label class="flex items-center justify-between gap-2 text-small text-secondary">
                <span>{locale === "zh" ? "预览颜色" : "Preview color"}</span>
                <span class="flex items-center gap-1.5">
                  <input
                    type="color"
                    value={`#${color || "18181b"}`}
                    onInput={(event) => setPreviewColor((event.target as HTMLInputElement).value.replace("#", ""))}
                    class="h-5 w-5 cursor-pointer rounded-sm border-0 bg-transparent p-0"
                    aria-label={t(locale, "design.colorPicker")}
                  />
                  <span class="font-mono text-caption text-tertiary">{color || "auto"}</span>
                </span>
              </label>
            </div>
          </div>
        </aside>

        <div class="min-w-0">
          <div class="flex flex-col gap-3 pt-4">
            <div class="flex items-center gap-2">
              <div class="relative flex h-11 min-w-0 flex-1 items-center gap-2 rounded-control border border-border-strong bg-bg-subtle pl-3 pr-2 focus-within:border-accent">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" class="shrink-0 text-tertiary" aria-hidden="true">
                  <circle cx="11" cy="11" r="8"></circle>
                  <path d="m21 21-4.3-4.3"></path>
                </svg>
                <input
                  type="search"
                  value={query}
                  onInput={(event) => commitQuery((event.target as HTMLInputElement).value)}
                  onKeyDown={(event) => {
                    if (event.key === "ArrowDown") {
                      event.preventDefault();
                      gridRef.current?.focus();
                      setCursor(0);
                    } else if (event.key === "Escape") {
                      if (query) {
                        event.preventDefault();
                        commitQuery("");
                      } else {
                        (event.target as HTMLInputElement).blur();
                      }
                    }
                  }}
                  placeholder={locale === "zh" ? `在 ${meta.name} 中搜索…` : `Search ${meta.name}…`}
                  aria-label={t(locale, "nav.search")}
                  class="min-w-0 flex-1 bg-transparent text-body text-text outline-none placeholder:text-tertiary"
                />
                {query && (
                  <button
                    type="button"
                    class="inline-flex h-7 w-7 items-center justify-center rounded-control text-tertiary u-hover hover:bg-bg-hover focus-ring"
                    aria-label={t(locale, "actions.clearAll")}
                    onClick={() => commitQuery("")}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"></path></svg>
                  </button>
                )}
                <span class="kbd hidden shrink-0 md:inline-flex" aria-hidden="true">/</span>
              </div>

              <button
                type="button"
                class="inline-flex h-11 items-center gap-1.5 rounded-control border border-border-strong px-3 text-small text-secondary u-hover hover:bg-bg-hover focus-ring lg:hidden"
                aria-expanded={filtersOpen}
                onClick={() => setFiltersOpen((open) => !open)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"></path></svg>
                {locale === "zh" ? "筛选" : "Filter"}
                {(cats.length > 0 || variant) && (
                  <span class="rounded-pill bg-accent px-1.5 text-caption text-on-accent">{cats.length + (variant ? 1 : 0)}</span>
                )}
              </button>
            </div>

            {filtersOpen && (
              <div class="rounded-panel border border-border bg-bg-subtle p-3 lg:hidden">
                <div class="max-h-48 flex flex-wrap gap-1.5 overflow-y-auto">
                  <button
                    type="button"
                    class="chip u-hover focus-ring"
                    aria-pressed={cats.length === 0}
                    onClick={() => {
                      setCats([]);
                      setParams({ cat: null });
                    }}
                  >
                    {locale === "zh" ? "全部" : "All"}
                  </button>
                  {meta.categories.map((category) => (
                    <button
                      key={category.slug}
                      type="button"
                      class="chip u-hover focus-ring"
                      aria-pressed={cats.includes(category.slug)}
                      onClick={() => toggleCat(category.slug)}
                    >
                      {categoryLabel(category.slug, locale)}
                      <span class="text-caption opacity-70">{category.count}</span>
                    </button>
                  ))}
                </div>
                {availableVariants.length > 0 && (
                  <div class="mt-3 flex flex-wrap gap-1.5 border-t border-border pt-3">
                    {availableVariants.map((value) => (
                      <button
                        key={value}
                        type="button"
                        class="chip u-hover focus-ring"
                        aria-pressed={variant === value}
                        onClick={() => pickVariant(value)}
                      >
                        {variantLabel(value, locale)}
                      </button>
                    ))}
                  </div>
                )}
                <div class="mt-3 flex flex-wrap items-center gap-3 border-t border-border pt-3 text-small text-secondary">
                  <div class="segmented">
                    {(["s", "m", "l"] as const).map((size) => (
                      <button key={size} type="button" class="segmented__option" aria-pressed={density === size} onClick={() => setDensity(size)}>
                        {size.toUpperCase()}
                      </button>
                    ))}
                  </div>
                  <button type="button" class="rounded-control px-2 py-1 u-hover hover:bg-bg-hover focus-ring" aria-pressed={showNames} onClick={toggleNames}>
                    {t(locale, "grid.showNames")}
                  </button>
                  <label class="flex items-center gap-1.5">
                    <span class="text-caption text-tertiary">{locale === "zh" ? "颜色" : "Color"}</span>
                    <input
                      type="color"
                      value={`#${color || "18181b"}`}
                      onInput={(event) => setPreviewColor((event.target as HTMLInputElement).value.replace("#", ""))}
                      class="h-5 w-5 rounded-sm border-0 bg-transparent p-0"
                      aria-label={t(locale, "design.colorPicker")}
                    />
                  </label>
                  <button
                    type="button"
                    class="rounded-control text-caption text-accent u-hover hover:opacity-80 focus-ring"
                    onClick={resetFilters}
                  >
                    {t(locale, "actions.clearAll")}
                  </button>
                </div>
              </div>
            )}

            {(cats.length > 0 || variant) && (
              <div class="flex flex-wrap items-center gap-1.5">
                {cats.map((slug) => (
                  <button
                    key={slug}
                    type="button"
                    class="inline-flex h-7 items-center gap-1 rounded-pill border border-accent/40 bg-accent-subtle px-2.5 text-caption text-accent u-hover hover:opacity-80 focus-ring"
                    onClick={() => toggleCat(slug)}
                  >
                    {categoryLabel(slug, locale)} <span aria-hidden="true">×</span>
                  </button>
                ))}
                {variant && (
                  <button
                    type="button"
                    class="inline-flex h-7 items-center gap-1 rounded-pill border border-accent/40 bg-accent-subtle px-2.5 text-caption text-accent u-hover hover:opacity-80 focus-ring"
                    onClick={() => pickVariant(variant)}
                  >
                    {variantLabel(variant, locale)} <span aria-hidden="true">×</span>
                  </button>
                )}
              </div>
            )}

            <div class="flex items-center gap-2 py-1 text-small text-tertiary">
              <p aria-live="polite">
                {locale === "zh"
                  ? `共 ${meta.total.toLocaleString("en-US")} 个图标 · 匹配 ${filtered.length.toLocaleString("en-US")} 个`
                  : `${meta.total.toLocaleString("en-US")} icons · ${filtered.length.toLocaleString("en-US")} matches`}
                {loading && <span class="ml-2 animate-pulse">…</span>}
              </p>
              <button
                type="button"
                class="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-control text-tertiary u-hover hover:bg-bg-hover hover:text-text focus-ring"
                aria-label={locale === "zh" ? "关系图" : "Graph view"}
                title={locale === "zh" ? "关系图" : "Graph view"}
                onClick={() => {
                  setGraphOpen(true);
                  setParams({ view: "graph" });
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><circle cx="6" cy="6" r="2"></circle><circle cx="18" cy="18" r="2"></circle><circle cx="18" cy="6" r="2"></circle><path d="M8 6h8M6 8v8l10 2M8.5 7.5l8 9"></path></svg>
              </button>
            </div>
          </div>

      {filtered.length === 0 ? (
        <div class="flex flex-col items-center gap-3 rounded-panel border border-dashed border-border px-6 py-16 text-center">
          <p class="text-h2 text-text">{t(locale, "collection.empty", { name: meta.name })}</p>
          {crossSets.length > 0 && (
            <p class="text-small text-secondary">
              {locale === "zh" ? "其他图标集中有匹配：" : "Matches in other sets: "}
              {crossSets.map((item, index) => (
                <span key={item.prefix}>
                  {index > 0 && "、"}
                  <a class="text-accent underline-offset-2 hover:underline" href={localePath(locale, `/icons/${item.prefix}`) + `?q=${encodeURIComponent(query)}`}>
                    {item.prefix} {item.count}
                  </a>
                </span>
              ))}
            </p>
          )}
          <button
            type="button"
            class="inline-flex h-8 items-center rounded-control border border-border-strong px-3 text-small text-text u-hover hover:bg-bg-hover focus-ring"
            onClick={() => {
              commitQuery("");
              setCats([]);
              setVariant("");
              setParams({ q: null, cat: null, variant: null });
            }}
          >
            {t(locale, "actions.clearAll")}
          </button>
        </div>
      ) : (
        <div
          ref={gridRef}
          class="icon-grid-root relative outline-none focus-visible:ring-0"
          style={
            virtual
              ? { height: `${rows * (rowHeight + GAP)}px` }
              : undefined
          }
          tabIndex={0}
          aria-label={meta.name}
          onKeyDown={onKeyDown}
        >
          <div
            style={
              virtual
                ? {
                    position: "absolute",
                    insetInline: "0",
                    top: `${startRow * (rowHeight + GAP)}px`,
                  }
                : undefined
            }
          >
            {Array.from({ length: Math.ceil(visible.length / Math.max(1, columns)) }).map(
              (_, rowIndex) => {
                const rowItems = visible.slice(
                  rowIndex * columns,
                  rowIndex * columns + columns,
                );
                return (
                  <div
                    key={startRow + rowIndex}
                    class="flex gap-1"
                    style={{ height: `${rowHeight}px`, marginBottom: `${GAP}px` }}
                  >
                    {rowItems.map((icon, columnIndex) => {
                      const index = startIndex + rowIndex * columns + columnIndex;
                      const selected = activeName === icon.name;
                      const bagged = inBag(prefix, icon.name);
                      return (
                        <button
                          key={icon.name}
                          type="button"
                          class="icon-tile u-hover"
                          data-density={density}
                          data-named={showNames ? "true" : "false"}
                          data-in-bag={bagged ? "true" : "false"}
                          data-focus={index === cursor ? "true" : "false"}
                          data-state={selected ? "selected" : undefined}
                          aria-pressed={selected}
                          tabIndex={-1}
                          aria-label={`${icon.name}，${meta.name}`}
                          title={icon.name}
                          style={color ? { color: `#${color}` } : undefined}
                          onClick={(event) => onTileClick(index, event)}
                          onDblClick={() => onTileDblClick(index)}
                          onPointerDown={() => onPointerDown(index)}
                          onPointerUp={onPointerUp}
                          onPointerLeave={onPointerUp}
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width={metrics.icon}
                            height={metrics.icon}
                            viewBox={`0 0 ${icon.width} ${icon.height}`}
                            aria-hidden="true"
                            dangerouslySetInnerHTML={{ __html: icon.body }}
                          />
                          {showNames && <span class="icon-tile__name">{icon.name}</span>}
                        </button>
                      );
                    })}
                  </div>
                );
              },
            )}
          </div>
        </div>
      )}

      {graphOpen && (
        <GraphView
          icons={filtered}
          title={`${meta.name} · ${locale === "zh" ? "关系图" : "graph"}`}
          labelClose={t(locale, "actions.close")}
          onClose={() => {
            setGraphOpen(false);
            setParams({ view: null });
          }}
        />
      )}

      {!showAll && icons.length < meta.total && props.pageCount > 1 && (
        <nav class="mt-6 flex flex-wrap items-center justify-center gap-2 text-small" aria-label="Pagination">
          {Array.from({ length: Math.min(props.pageCount, 12) }).map((_, index) => {
            const number = index + 1;
            return (
              <a
                key={number}
                href={number === 1 ? basePath : `${basePath}/page/${number}`}
                class="inline-flex h-8 min-w-8 items-center justify-center rounded-control border border-border px-2 u-hover hover:bg-bg-hover focus-ring"
                aria-current={number === page ? "page" : undefined}
              >
                {number}
              </a>
            );
          })}
          {props.pageCount > 12 && <span class="text-tertiary">… {props.pageCount}</span>}
          <button
            type="button"
            class="inline-flex h-8 items-center rounded-control px-2 text-small text-accent u-hover hover:opacity-80 focus-ring"
            onClick={() => {
              setShowAll(true);
              setParams({ all: "1" });
            }}
          >
            {locale === "zh" ? "显示全部" : "Show all"}
          </button>
        </nav>
      )}
        </div>
      </div>
    </div>
  );
}

function mergeIcons(current: ChunkIcon[], addition: ChunkIcon[]): ChunkIcon[] {
  if (addition.length === 0) return current;
  const seen = new Set(current.map((icon) => icon.name));
  const merged = [...current];
  for (const icon of addition) {
    if (!seen.has(icon.name)) {
      seen.add(icon.name);
      merged.push(icon);
    }
  }
  return merged;
}
