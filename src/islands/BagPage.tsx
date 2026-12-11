import { useEffect, useMemo, useState } from "preact/hooks";
import { t, type Locale } from "../lib/i18n";
import {
  addMany,
  bag,
  clearBag,
  hydrateBag,
  parseRef,
  removeMany,
} from "../lib/store/bag";
import { loadIconsByRef } from "../lib/data.client";
import type { ChunkIcon } from "../lib/types";
import { collections } from "../generated/collections";
import { showToast } from "../lib/store/ui";
import { settings } from "../lib/store/settings";
import { withBase } from "../lib/base";
import {
  type ExportMode,
  downloadBlob,
  exportZip,
  shareBag,
} from "../lib/export/bag";

interface Props {
  locale: Locale;
}

export default function BagPage({ locale }: Props) {
  const refs = bag.value;
  const [icons, setIcons] = useState<Map<string, ChunkIcon>>(new Map());
  const [busy, setBusy] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    void hydrateBag();
  }, []);

  useEffect(() => {
    if (refs.length === 0) {
      setIcons(new Map());
      return;
    }
    let cancelled = false;
    void loadIconsByRef(refs.map(parseRef)).then((map) => {
      if (!cancelled) setIcons(map);
    });
    return () => {
      cancelled = true;
    };
  }, [refs.length]);

  const grouped = useMemo(() => {
    const map = new Map<string, { name: string; icon?: ChunkIcon }[]>();
    for (const ref of refs) {
      const { prefix, name } = parseRef(ref);
      const list = map.get(prefix) ?? [];
      list.push({ name, icon: icons.get(ref) });
      map.set(prefix, list);
    }
    return [...map.entries()];
  }, [refs, icons]);

  async function runExport(mode: ExportMode) {
    setMenu(false);
    setBusy(true);
    try {
      const list: { prefix: string; icon: ChunkIcon }[] = [];
      for (const ref of refs) {
        const icon = icons.get(ref);
        if (icon) list.push({ prefix: parseRef(ref).prefix, icon });
      }
      const { blob, filename } = await exportZip(list, mode, {
        naming: settings.value.naming,
        format: settings.value.format,
      });
      downloadBlob(blob, filename);
      showToast(t(locale, "bag.done", { n: list.length }));
    } finally {
      setBusy(false);
    }
  }

  function doShare() {
    const link = shareBag(refs, locale);
    void navigator.clipboard.writeText(link).then(() => {
      showToast(t(locale, "bag.copied"), { duration: 3000 });
    });
  }

  return (
    <div class="mx-auto max-w-[var(--content-max)] px-4 py-8 pb-24">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 class="text-h1 text-text">{t(locale, "bag.title")}</h1>
          <p class="mt-1 text-small text-secondary">{t(locale, "bag.count", { n: refs.length })}</p>
        </div>
        {refs.length > 0 && (
          <div class="flex flex-wrap items-center gap-2">
            <div class="relative">
              <button
                type="button"
                class="inline-flex h-9 items-center gap-1.5 rounded-control bg-accent px-3 text-small font-medium text-on-accent u-hover hover:opacity-90 focus-ring"
                aria-expanded={menu}
                onClick={() => setMenu((open) => !open)}
              >
                {busy ? t(locale, "bag.exporting") : t(locale, "bag.export")}
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6"></path></svg>
              </button>
              {menu && (
                <div class="absolute right-0 top-10 z-30 w-56 rounded-panel border border-border bg-bg p-1 shadow-[var(--shadow-popover)]">
                  {(["svg", "components", "sprite", "json"] as ExportMode[]).map((mode) => (
                    <button key={mode} type="button" class="block w-full rounded-control px-2 py-1.5 text-left text-small text-text u-hover hover:bg-bg-hover focus-ring" onClick={() => void runExport(mode)}>
                      {t(locale, `bag.${mode}`)}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button type="button" class="inline-flex h-9 items-center rounded-control border border-border-strong px-3 text-small text-text u-hover hover:bg-bg-hover focus-ring" onClick={doShare}>
              {t(locale, "bag.share")}
            </button>
            <button
              type="button"
              class="inline-flex h-9 items-center rounded-control border border-border-strong px-3 text-small text-text u-hover hover:bg-bg-hover focus-ring"
              onClick={() => {
                const previous = [...refs];
                clearBag();
                showToast(t(locale, "bag.clear"), {
                  actionLabel: t(locale, "bag.undo"),
                  duration: 5000,
                  onAction: () => addMany(previous),
                });
              }}
            >
              {t(locale, "bag.clear")}
            </button>
          </div>
        )}
      </div>

      {refs.length === 0 ? (
        <div class="mt-10 rounded-panel border border-dashed border-border px-6 py-16 text-center">
          <p class="text-h2 text-text">{t(locale, "bag.empty")}</p>
          <p class="mt-1 text-small text-secondary">{t(locale, "panel.similar")}</p>
          <a href={withBase(locale === "zh" ? "/zh/collections" : "/collections")} class="mt-4 inline-flex h-9 items-center rounded-control bg-accent px-3 text-small font-medium text-on-accent u-hover hover:opacity-90 focus-ring">
            {t(locale, "nav.collections")}
          </a>
        </div>
      ) : (
        <div class="mt-6 space-y-8">
          {grouped.map(([prefix, items]) => {
            const collection = collections.find((item) => item.prefix === prefix);
            return (
              <section key={prefix}>
                <div class="flex items-center justify-between">
                  <h2 class="text-h2 text-text">
                    <a href={withBase(locale === "zh" ? `/zh/icons/${prefix}` : `/icons/${prefix}`)} class="rounded-control u-hover hover:text-accent focus-ring">
                      {collection?.name ?? prefix}
                    </a>{" "}
                    <span class="text-caption font-normal text-tertiary">{items.length}</span>
                  </h2>
                  <button
                    type="button"
                    class="rounded-control text-caption text-tertiary u-hover hover:text-danger focus-ring"
                    onClick={() => removeMany(items.map((item) => `${prefix}:${item.name}`))}
                  >
                    {t(locale, "actions.clearAll")}
                  </button>
                </div>
                <ul class="mt-2 grid grid-cols-4 gap-1 sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-12">
                  {items.map((item) => (
                    <li key={item.name} class="group relative">
                      <a
                        href={withBase(locale === "zh" ? `/zh/icons/${prefix}/${item.name}` : `/icons/${prefix}/${item.name}`)}
                        class="icon-tile u-hover focus-ring !h-[76px] !w-full flex-col gap-1"
                        data-named="true"
                        title={item.name}
                      >
                        {item.icon ? (
                          <svg width="24" height="24" viewBox={`0 0 ${item.icon.width} ${item.icon.height}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: item.icon.body }} />
                        ) : (
                          <span class="h-6 w-6 animate-pulse rounded bg-bg-hover" />
                        )}
                        <span class="icon-tile__name">{item.name}</span>
                      </a>
                      <button
                        type="button"
                        class="absolute right-1 top-1 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-border bg-bg text-caption text-secondary opacity-0 u-hover hover:text-danger group-hover:opacity-100 group-focus-within:opacity-100 focus:opacity-100 focus-ring"
                        aria-label={`${t(locale, "bag.remove")} ${item.name}`}
                        onClick={() => removeMany([`${prefix}:${item.name}`])}
                      >
                        ×
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
