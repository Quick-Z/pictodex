import { useEffect, useState } from "preact/hooks";
import type { Locale } from "../lib/i18n";
import type { ChunkIcon, CollectionMeta } from "../lib/types";
import { loadAllIcons, loadIconsByRef, loadNames } from "../lib/data.client";
import {
  activeIcon,
  allRemembered,
  closePanel,
  iconVersion,
  openPanel,
  recallIcon,
  rememberIcons,
  rememberIcon,
} from "../lib/store/selection";
import { settings } from "../lib/store/settings";
import IconDetail from "./IconDetail";
import { collections } from "../generated/collections";

interface Props {
  locale: Locale;
  meta: CollectionMeta;
}

function words(name: string): string[] {
  return name.split(/[-_0-9]+/).filter(Boolean);
}

function similarity(a: string, b: string): number {
  const wa = words(a);
  const wb = words(b);
  let shared = 0;
  for (const word of wa) if (wb.includes(word)) shared++;
  let score = shared * 10;
  if (a.startsWith(b.split("-")[0] ?? "")) score += 3;
  if (a.includes(b) || b.includes(a)) score += 6;
  return score;
}

export default function IconPanel({ locale, meta }: Props) {
  const active = activeIcon.value;
  const [icon, setIcon] = useState<ChunkIcon | null>(null);
  const [sameName, setSameName] = useState<{ prefix: string; label: string }[]>([]);
  iconVersion.value;

  // Initial URL state / back-forward handling.
  useEffect(() => {
    const sync = () => {
      const url = new URL(window.location.href);
      const name = url.searchParams.get("icon");
      if (name && activeIcon.value?.name !== name) {
        openPanel(meta.prefix, name, false);
      } else if (!name && activeIcon.value) {
        activeIcon.value = null;
      }
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [meta.prefix]);

  // Load the active icon body.
  useEffect(() => {
    if (!active || active.prefix !== meta.prefix) {
      setIcon(null);
      return;
    }
    const cached = recallIcon(active.prefix, active.name);
    if (cached) {
      setIcon(cached);
      return;
    }
    let cancelled = false;
    void loadIconsByRef([{ prefix: active.prefix, name: active.name }]).then((map) => {
      const found = map.get(`${active.prefix}:${active.name}`);
      if (!cancelled && found) {
        rememberIcon(active.prefix, found);
        setIcon(found);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [active?.prefix, active?.name, meta.prefix]);

  // Make sure the whole set is available for "similar icons".
  useEffect(() => {
    if (!active) return;
    if (allRemembered(meta.prefix).length >= Math.min(meta.total, 200)) return;
    void loadAllIcons(meta.prefix, (chunk) => rememberIcons(meta.prefix, chunk));
  }, [active?.prefix, meta.prefix]);

  // Other sets that contain an icon with the same name.
  useEffect(() => {
    if (!active || active.prefix !== meta.prefix) {
      setSameName([]);
      return;
    }
    let cancelled = false;
    const others = collections.filter((item) => item.prefix !== meta.prefix);
    void Promise.all(
      others.map(async (item) => {
        try {
          const names = await loadNames(item.prefix);
          return names.includes(active.name) ? { prefix: item.prefix, label: item.name } : null;
        } catch {
          return null;
        }
      }),
    ).then((results) => {
      if (!cancelled) {
        setSameName(results.filter((item): item is { prefix: string; label: string } => item !== null));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [active?.prefix, active?.name, meta.prefix]);

  useEffect(() => {
    const open = Boolean(active);
    document.body.dataset.panelOpen = open ? "true" : "false";
    document.body.dataset.panelPosition = settings.value.panel;
    return () => {
      document.body.dataset.panelOpen = "false";
    };
  }, [active, settings.value.panel]);

  if (!active || active.prefix !== meta.prefix || !icon) return null;

  const similar = allRemembered(meta.prefix)
    .filter((item) => item.name !== icon.name)
    .map((item) => ({ item, score: similarity(item.name, icon.name) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.item.name.length - b.item.name.length)
    .slice(0, 24)
    .map((entry) => ({ ...entry.item, prefix: meta.prefix }));

  function close() {
    if (window.history.state?.panel) window.history.back();
    else closePanel();
  }

  function openSimilar(_prefix: string, name: string) {
    openPanel(meta.prefix, name, true);
  }

  return (
    <>
      <div class="scrim fixed inset-0 z-40 xl:hidden" onClick={close} aria-hidden="true" />
      <aside
        class="fixed inset-x-0 bottom-0 z-50 max-h-[88dvh] w-full overflow-y-auto rounded-t-panel border-t border-border bg-bg shadow-[var(--shadow-float)] md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:max-w-[420px] md:rounded-none md:border-l md:border-t-0 xl:top-[var(--topbar-height)] xl:w-[var(--panel-width)] xl:max-w-none xl:shadow-none"
        aria-label={`${icon.name} — ${meta.name}`}
      >
        <div class="mx-auto mt-2 h-1 w-10 rounded-pill bg-border-strong md:hidden" aria-hidden="true" />
        <IconDetail
          locale={locale}
          icon={{ ...icon, prefix: meta.prefix }}
          collection={{
            prefix: meta.prefix,
            name: meta.name,
            height: meta.height,
            total: meta.total,
            license: meta.license,
            author: meta.author,
          }}
          similar={similar}
          sameName={sameName}
          variant="overlay"
          onClose={close}
          onOpenSimilar={openSimilar}
        />
      </aside>
    </>
  );
}
