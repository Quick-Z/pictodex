import { useEffect, useState } from "preact/hooks";
import { localePath, t, type Locale } from "../lib/i18n";
import { asset, withBase } from "../lib/base";
import {
  bag,
  bagCount,
  clearBag,
  hydrateBag,
  parseRef,
  addMany,
} from "../lib/store/bag";
import { hydrateFavorites } from "../lib/store/favorites";
import { hydrateSettings, settings } from "../lib/store/settings";
import {
  dismissToast,
  online,
  pendingUpdate,
  shortcutsOpen,
  showToast,
  toast,
} from "../lib/store/ui";
import { loadIconsByRef } from "../lib/data.client";
import type { ChunkIcon } from "../lib/types";
import {
  type ExportMode,
  downloadBlob,
  exportZip,
  shareBag,
} from "../lib/export/bag";

interface Props {
  locale: Locale;
}

export default function AppRoot({ locale }: Props) {
  const [exporting, setExporting] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const count = bagCount.value;
  const message = toast.value;
  
  useEffect(() => {
    void hydrateSettings();
    void hydrateBag();
    void hydrateFavorites();
    online.value = navigator.onLine;
    const updateOnline = () => {
      online.value = navigator.onLine;
    };
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    return () => {
      window.removeEventListener("online", updateOnline);
      window.removeEventListener("offline", updateOnline);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const close = () => setMenuOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [menuOpen]);

  // Remember the last visited icon sets for the home page.
  useEffect(() => {
    const base = document.querySelector('meta[name="app-base"]')?.getAttribute("content") ?? "/";
    const path = window.location.pathname.startsWith(base)
      ? window.location.pathname.slice(base.replace(/\/$/, "").length)
      : window.location.pathname;
    const match = path.match(/^\/(?:en\/)?icons\/([^/]+)\/?$/);
    if (!match?.[1]) return;
    try {
      const key = "pictodex:recent-collections";
      const previous = JSON.parse(localStorage.getItem(key) ?? "[]") as unknown;
      const list = Array.isArray(previous)
        ? previous.filter((value): value is string => typeof value === "string")
        : [];
      const next = [match[1], ...list.filter((prefix) => prefix !== match[1])].slice(0, 8);
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, []);

  // Keep the topbar badge in sync.
  useEffect(() => {
    const badge = document.getElementById("bag-count");
    if (!badge) return;
    badge.textContent = String(count);
    badge.classList.toggle("hidden", count === 0);
  }, [count]);

  // Shared bag links (/bag#...).
  useEffect(() => {
    if (!window.location.pathname.endsWith("/bag")) return;
    if (!window.location.hash) return;
    void import("../lib/export/bag").then(({ readSharedBag }) => {
      const shared = readSharedBag(window.location.hash);
      if (shared.length) {
        clearBag();
        addMany(shared);
        window.history.replaceState({}, "", window.location.pathname);
        showToast(`${shared.length} ${t(locale, "nav.bag")}`);
      }
    });
  }, []);

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !import.meta.env.PROD) return;
    navigator.serviceWorker
      .register(asset("/sw.js"))
      .then((registration) => {
        if (registration.waiting) pendingUpdate.value = true;
        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          installing?.addEventListener("statechange", () => {
            if (installing.state === "installed" && navigator.serviceWorker.controller) {
              pendingUpdate.value = true;
            }
          });
        });
      })
      .catch(() => {});
  }, []);

  // Global keyboard: search focus and shortcut help.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const typing =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable;

      if (event.key === "/" || ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k")) {
        if (typing) return;
        const input = document.querySelector<HTMLInputElement>('main input[type="search"], input[type="search"]');
        event.preventDefault();
        if (input) {
          input.focus();
          input.select();
        } else {
          window.location.href = localePath(locale, "/search");
        }
        return;
      }
      if (event.key === "?" && !typing) {
        event.preventDefault();
        shortcutsOpen.value = true;
      }
      if (event.key === "Escape" && shortcutsOpen.value) {
        shortcutsOpen.value = false;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function runExport(mode: ExportMode) {
    setMenuOpen(false);
    if (!bag.value.length) return;
    setExporting(true);
    setProgress(0);
    try {
      const parsed = bag.value.map((ref) => parseRef(ref));
      const icons = await loadIconsByRef(parsed);
      setProgress(50);
      const list: { prefix: string; icon: ChunkIcon }[] = [];
      for (const ref of parsed) {
        const icon = icons.get(`${ref.prefix}:${ref.name}`);
        if (icon) list.push({ prefix: ref.prefix, icon });
      }
      const { blob, filename } = await exportZip(list, mode, {
        format: settings.value.format,
        naming: settings.value.naming,
      });
      setProgress(100);
      downloadBlob(blob, filename);
      showToast(t(locale, "bag.done", { n: list.length }));
    } catch {
      showToast("Export failed", { duration: 4000 });
    } finally {
      setExporting(false);
      setProgress(0);
    }
  }

  function doShare() {
    setMenuOpen(false);
    const link = shareBag(bag.value, locale);
    void navigator.clipboard.writeText(link).then(
      () => showToast(t(locale, "bag.copied"), { duration: 3000 }),
      () => showToast(link, { duration: 5000 }),
    );
  }

  function doClear() {
    const previous = [...bag.value];
    clearBag();
    showToast(t(locale, "bag.clear"), {
      actionLabel: t(locale, "bag.undo"),
      duration: 5000,
      onAction: () => addMany(previous),
    });
  }

  const showBar = count > 0 && !exporting;
  const shortcutRows: [string, string][] = [
    ["/ · ⌘K", t(locale, "shortcuts.focusSearch")],
    ["↑ ↓ ← →", t(locale, "shortcuts.move")],
    ["Enter", t(locale, "shortcuts.open")],
    ["C", t(locale, "shortcuts.copy")],
    ["Shift + C", t(locale, "shortcuts.copyId")],
    ["B", t(locale, "shortcuts.bag")],
    ["F", t(locale, "shortcuts.favorite")],
    ["D", t(locale, "shortcuts.download")],
    ["Esc", t(locale, "shortcuts.close")],
    ["?", t(locale, "shortcuts.help")],
  ];

  return (
    <>
      {!online.value && (
        <div class="fixed inset-x-0 top-[var(--topbar-height)] z-30 border-b border-warning/40 bg-warning/15 px-4 py-1.5 text-center text-caption text-warning">
          {t(locale, "offline.banner")}
        </div>
      )}

      {(showBar || exporting) && (
        <div class="fixed inset-x-0 bottom-4 z-40 flex justify-center px-4">
          <div class="flex max-w-full items-center gap-2 rounded-pill border border-border bg-bg px-3 py-2 shadow-[var(--shadow-float)]">
            <span class="whitespace-nowrap text-small text-text">
              {exporting
                ? t(locale, "bag.exporting")
                : t(locale, "bag.count", { n: count })}
            </span>
            {exporting ? (
              <span class="h-1.5 w-24 overflow-hidden rounded-pill bg-bg-hover">
                <span
                  class="block h-full rounded-pill bg-accent transition-[width] duration-200"
                  style={{ width: `${progress}%` }}
                />
              </span>
            ) : (
              <>
                <div class="relative">
                  <button
                    type="button"
                    class="inline-flex h-8 items-center gap-1 rounded-control bg-accent px-2.5 text-small font-medium text-on-accent u-hover hover:opacity-90 focus-ring"
                    aria-expanded={menuOpen}
                    onClick={(event) => {
                      event.stopPropagation();
                      setMenuOpen((open) => !open);
                    }}
                  >
                    {t(locale, "bag.export")}
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6"></path></svg>
                  </button>
                  {menuOpen && (
                    <div
                      class="absolute bottom-10 left-1/2 z-50 w-56 -translate-x-1/2 rounded-panel border border-border bg-bg p-1 shadow-[var(--shadow-popover)]"
                      onClick={(event) => event.stopPropagation()}
                    >
                      {(["svg", "components", "sprite", "json"] as ExportMode[]).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          class="block w-full rounded-control px-2 py-1.5 text-left text-small text-text u-hover hover:bg-bg-hover focus-ring"
                          onClick={() => void runExport(mode)}
                        >
                          {t(locale, `bag.${mode}`)}
                        </button>
                      ))}
                      <div class="my-1 border-t border-border" />
                      <button type="button" class="block w-full rounded-control px-2 py-1.5 text-left text-small text-text u-hover hover:bg-bg-hover focus-ring" onClick={doShare}>
                        {t(locale, "bag.share")}
                      </button>
                      <button
                        type="button"
                        class="block w-full rounded-control px-2 py-1.5 text-left text-small text-text u-hover hover:bg-bg-hover focus-ring"
                        onClick={() => {
                          setMenuOpen(false);
                          const ids = bag.value.join("\n");
                          void navigator.clipboard.writeText(ids).then(() => showToast(t(locale, "bag.copyIds")));
                        }}
                      >
                        {t(locale, "bag.copyIds")}
                      </button>
                    </div>
                  )}
                </div>
                <a
                  href={localePath(locale, "/bag")}
                  class="inline-flex h-8 items-center rounded-control px-2 text-small text-secondary u-hover hover:bg-bg-hover focus-ring"
                >
                  {t(locale, "actions.open")}
                </a>
                <button
                  type="button"
                  class="inline-flex h-8 items-center rounded-control px-2 text-small text-secondary u-hover hover:bg-bg-hover focus-ring"
                  onClick={doClear}
                >
                  {t(locale, "bag.clear")}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {message && (
        <div class="fixed inset-x-0 bottom-20 z-[80] flex justify-center px-4">
          <div class="flex items-center gap-2 rounded-control bg-[var(--inverse-bg)] px-3 py-2 text-small text-[var(--inverse-text)] shadow-[var(--shadow-popover)]">
            <span>{message.message}</span>
            {message.actionLabel && (
              <button
                type="button"
                class="rounded-control px-1.5 font-medium text-[var(--accent)] u-hover hover:opacity-80 focus-ring"
                onClick={() => {
                  message.onAction?.();
                  dismissToast();
                }}
              >
                {message.actionLabel}
              </button>
            )}
            <button
              type="button"
              class="rounded-control px-1 text-caption opacity-70 u-hover hover:opacity-100 focus-ring"
              aria-label={t(locale, "actions.close")}
              onClick={dismissToast}
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {pendingUpdate.value && (
        <button
          type="button"
          class="fixed bottom-4 left-4 z-40 rounded-control border border-border bg-bg px-3 py-2 text-small text-text shadow-[var(--shadow-popover)] u-hover hover:bg-bg-hover focus-ring"
          onClick={async () => {
            const registration = await navigator.serviceWorker?.getRegistration();
            registration?.waiting?.postMessage({ type: "SKIP_WAITING" });
            setTimeout(() => window.location.reload(), 120);
          }}
        >
          {t(locale, "offline.update")} · {t(locale, "offline.refresh")}
        </button>
      )}

      {shortcutsOpen.value && (
        <div class="fixed inset-0 z-[80] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="shortcuts-title">
          <div class="scrim absolute inset-0" onClick={() => (shortcutsOpen.value = false)} aria-hidden="true" />
          <div class="relative w-full max-w-lg overflow-hidden rounded-panel border border-border bg-bg shadow-[var(--shadow-float)]">
            <div class="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 id="shortcuts-title" class="text-h2 text-text">{t(locale, "shortcuts.title")}</h2>
              <button
                type="button"
                class="inline-flex h-8 w-8 items-center justify-center rounded-control text-secondary u-hover hover:bg-bg-hover focus-ring"
                aria-label={t(locale, "actions.close")}
                onClick={() => { shortcutsOpen.value = false; }}
              >
                ✕
              </button>
            </div>
            <dl class="grid gap-1 p-4 text-small">
              {shortcutRows.map(([key, label]) => (
                <div class="flex items-center justify-between gap-4 py-0.5">
                  <dt class="font-mono text-caption text-secondary">{key}</dt>
                  <dd class="text-text">{label}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}
    </>
  );
}
