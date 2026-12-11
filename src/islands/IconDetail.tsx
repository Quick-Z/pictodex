import { useEffect, useMemo, useState } from "preact/hooks";
import type { Locale } from "../lib/i18n";
import { t } from "../lib/i18n";
import type { Customization, IconLike } from "../lib/formats/customize";
import { customizedBody } from "../lib/formats/customize";
import { formatIcon } from "../lib/formats";
import {
  copyIcon,
  copyText,
  downloadPng,
  downloadSvg,
  labelFor,
  triggerDownload,
} from "../lib/actions";
import { settings, updateSettings, FORMAT_LABELS, type CopyFormat } from "../lib/store/settings";
import { highlight } from "../lib/highlight";
import { withBase } from "../lib/base";
import { localePath } from "../lib/i18n";
import { inBag, toggleBag } from "../lib/store/bag";
import { isFavorite, toggleFavorite } from "../lib/store/favorites";
import { showToast } from "../lib/store/ui";
import { stepPanel } from "../lib/store/selection";
import type { NameCase } from "../lib/types";

export interface DetailCollection {
  prefix: string;
  name: string;
  height: number;
  total: number;
  license: { title: string; spdx?: string; url?: string };
  author: { name: string; url?: string };
}

export interface DetailIcon extends IconLike {
  categories?: string[];
}

interface Props {
  locale: Locale;
  icon: DetailIcon;
  collection: DetailCollection;
  similar: DetailIcon[];
  sameName: { prefix: string; label: string }[];
  variant: "page" | "overlay";
  onClose?: () => void;
  onOpenSimilar?: (prefix: string, name: string) => void;
}

const SWATCHES = [
  "var(--text)",
  "var(--swatch-zinc)",
  "var(--swatch-slate)",
  "var(--swatch-indigo)",
  "var(--swatch-violet)",
  "var(--swatch-sky)",
  "var(--swatch-emerald)",
  "var(--swatch-amber)",
  "var(--swatch-rose)",
];

const BG_CLASSES = {
  light: "bg-white",
  dark: "bg-[#0b0b0c]",
  checker: "checker",
} as const;

export default function IconDetail(props: Props) {
  const { locale, icon, collection, variant } = props;
  const [bg, setBg] = useState<keyof typeof BG_CLASSES>("light");
  const [color, setColor] = useState("");
  const [size, setSize] = useState(icon.width);
  const [strokeWidth, setStrokeWidth] = useState<number | undefined>();
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [rotate, setRotate] = useState<0 | 90 | 180 | 270>(0);
  const [format, setFormat] = useState<CopyFormat>(settings.value.format);
  const [formatMenu, setFormatMenu] = useState(false);
  const [tab, setTab] = useState<"style" | "code" | "download">("style");

  const strokeIcon = /stroke="/.test(icon.body);
  const customized = Boolean(color || strokeWidth || flipH || flipV || rotate);

  const customize: Customization = useMemo(
    () => ({
      ...(color ? { color } : {}),
      size,
      ...(strokeWidth ? { strokeWidth } : {}),
      ...(flipH ? { flipH: true } : {}),
      ...(flipV ? { flipV: true } : {}),
      ...(rotate ? { rotate } : {}),
    }),
    [color, size, strokeWidth, flipH, flipV, rotate],
  );

  const formatted = useMemo(
    () =>
      formatIcon(format, icon, {
        naming: settings.value.naming,
        customize,
      }),
    [format, icon, customize, settings.value.naming],
  );

  const highlighted = useMemo(
    () => highlight(formatted.code, formatted.language),
    [formatted.code, formatted.language],
  );



  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT") return;
      if (event.key === "Escape" && variant === "overlay") props.onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [variant]);

  function chooseFormat(next: CopyFormat) {
    setFormat(next);
    updateSettings({ format: next });
    setFormatMenu(false);
  }

  function copyCurrent() {
    void copyIcon(icon, customize, format);
  }

  function reset() {
    setColor("");
    setStrokeWidth(undefined);
    setFlipH(false);
    setFlipV(false);
    setRotate(0);
    setSize(icon.width);
  }

  function copyName() {
    void copyText(`${icon.prefix}:${icon.name}`).then((ok) => {
      if (ok) showToast(`${icon.prefix}:${icon.name}`);
    });
  }

  function downloadComponent() {
    const componentFormats: CopyFormat[] = ["react", "vue", "svelte", "solid", "qwik", "astro"];
    const chosen = componentFormats.includes(format) ? format : "react";
    const result = formatIcon(chosen, icon, { naming: settings.value.naming, customize });
    const type = "text/plain";
    triggerDownload(new Blob([result.code], { type }), result.filename);
  }

  function copyAttribution() {
    const text = `${collection.name} icon by ${collection.author.name}, licensed under ${collection.license.title}.`;
    void copyText(text).then((ok) => ok && showToast(text));
  }

  const body = customizedBody(icon, customize);
  const previewSize = 96;
  const previewColor = color || (bg === "light" ? "#18181b" : bg === "dark" ? "#fafafa" : undefined);

  const sameName = props.sameName;

  return (
    <div class={variant === "page" ? "" : "flex h-full flex-col"}>
      <header class={variant === "overlay" ? "flex items-center justify-between gap-2 border-b border-border px-4 py-3" : "hidden"}>
        <div class="min-w-0">
          <p class="truncate text-small text-secondary">{collection.name}</p>
          <h2 class="truncate text-h2 text-text">{icon.name}</h2>
        </div>
        <div class="flex items-center gap-1">
          {variant === "overlay" && (
            <>
              <button
                type="button"
                class="inline-flex h-8 w-8 items-center justify-center rounded-control text-secondary u-hover hover:bg-bg-hover focus-ring"
                aria-label={t(locale, "panel.prev")}
                title={t(locale, "panel.prev")}
                onClick={() => stepPanel(-1)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="m15 18-6-6 6-6"></path></svg>
              </button>
              <button
                type="button"
                class="inline-flex h-8 w-8 items-center justify-center rounded-control text-secondary u-hover hover:bg-bg-hover focus-ring"
                aria-label={t(locale, "panel.next")}
                title={t(locale, "panel.next")}
                onClick={() => stepPanel(1)}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="m9 18 6-6-6-6"></path></svg>
              </button>
            </>
          )}
          {variant === "overlay" && (
            <button
              type="button"
              class="inline-flex h-8 w-8 items-center justify-center rounded-control text-secondary u-hover hover:bg-bg-hover focus-ring"
              aria-label={t(locale, "actions.close")}
              onClick={props.onClose}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"></path></svg>
            </button>
          )}
        </div>
      </header>

      <div class={variant === "overlay" ? "flex-1 overflow-y-auto" : ""}>
        <div class="p-4">
          <div class={`checker-wrap relative flex h-40 items-center justify-center rounded-panel border border-border ${BG_CLASSES[bg]}`}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width={previewSize}
              height={previewSize}
              viewBox={`0 0 ${icon.width} ${icon.height}`}
              style={previewColor ? { color: previewColor } : undefined}
              dangerouslySetInnerHTML={{ __html: body }}
            />
          </div>
          <div class="mt-2 flex items-center justify-between">
            <div class="segmented" role="group" aria-label={t(locale, "panel.background")}>
              {(["light", "dark", "checker"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  class="segmented__option u-hover"
                  aria-pressed={bg === value}
                  onClick={() => setBg(value)}
                >
                  {t(locale, value === "checker" ? "panel.checker" : value === "light" ? "settingsPage.light" : "settingsPage.dark")}
                </button>
              ))}
            </div>
            <button
              type="button"
              class="rounded-control text-caption text-secondary u-hover hover:text-text focus-ring"
              onClick={copyName}
              title={t(locale, "actions.copy")}
            >
              {icon.prefix}:{icon.name}
            </button>
          </div>

          <div class="mt-2 flex items-end justify-center gap-3 rounded-control bg-bg-subtle py-2">
            {[16, 24, 32, 48].map((px) => (
              <span key={px} class="flex flex-col items-center gap-1 text-caption text-tertiary">
                <span class="flex h-12 items-end pb-1">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width={px}
                    height={px}
                    viewBox={`0 0 ${icon.width} ${icon.height}`}
                    style={color ? { color } : undefined}
                    dangerouslySetInnerHTML={{ __html: body }}
                  />
                </span>
                <span>{px}</span>
              </span>
            ))}
          </div>

          <div class="mt-4 flex items-stretch gap-2">
            <div class="relative flex-1">
              <button
                type="button"
                class="inline-flex h-9 w-full items-center justify-center gap-2 rounded-control bg-accent px-3 text-body font-medium text-on-accent u-hover hover:opacity-90 focus-ring"
                onClick={copyCurrent}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
                {t(locale, "actions.copy")} {labelFor(format)}
              </button>
              <button
                type="button"
                class="absolute right-0 top-0 inline-flex h-9 w-8 items-center justify-center rounded-control text-on-accent u-hover hover:bg-black/10 focus-ring"
                aria-label={t(locale, "panel.formats")}
                aria-expanded={formatMenu}
                onClick={() => setFormatMenu((open) => !open)}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m6 9 6 6 6-6"></path></svg>
              </button>
              {formatMenu && (
                <div class="absolute left-0 right-0 top-10 z-20 max-h-72 overflow-y-auto rounded-panel border border-border bg-bg p-1 shadow-[var(--shadow-popover)]">
                  {(Object.keys(FORMAT_LABELS) as CopyFormat[]).map((value) => (
                    <button
                      key={value}
                      type="button"
                      class="flex w-full items-center justify-between rounded-control px-2 py-1.5 text-left text-small u-hover hover:bg-bg-hover focus-ring"
                      onClick={() => chooseFormat(value)}
                    >
                      <span class={value === format ? "text-accent" : "text-text"}>{FORMAT_LABELS[value]}</span>
                      {value === format && <span class="text-accent">✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              class="inline-flex h-9 w-9 items-center justify-center rounded-control border border-border-strong text-secondary u-hover hover:bg-bg-hover focus-ring"
              aria-label={t(locale, "actions.addToBag")}
              aria-pressed={inBag(icon.prefix, icon.name)}
              onClick={() => {
                const added = toggleBag(icon.prefix, icon.name);
                showToast(added ? t(locale, "actions.addToBag") : t(locale, "actions.removeFromBag"));
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"></path><path d="M3 6h18"></path><path d="M16 10a4 4 0 0 1-8 0"></path></svg>
            </button>
            <button
              type="button"
              class="inline-flex h-9 w-9 items-center justify-center rounded-control border border-border-strong text-secondary u-hover hover:bg-bg-hover focus-ring"
              aria-label={t(locale, "actions.favorite")}
              aria-pressed={isFavorite(icon.prefix, icon.name)}
              onClick={() => {
                const added = toggleFavorite(icon.prefix, icon.name);
                showToast(added ? "★" : "☆");
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"></path></svg>
            </button>
          </div>

          {customized && (
            <div class="mt-2 flex items-center justify-between text-caption">
              <span class="text-tertiary">{t(locale, "panel.applied")}</span>
              <button type="button" class="rounded-control text-accent u-hover hover:opacity-80 focus-ring" onClick={reset}>
                {t(locale, "panel.reset")}
              </button>
            </div>
          )}
        </div>

        <div class="flex gap-1 border-t border-border px-4 pt-3" role="tablist">
          {(["style", "code", "download"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              class={[
                "rounded-control px-3 py-1.5 text-small u-hover focus-ring",
                tab === value ? "bg-accent-subtle text-accent" : "text-secondary hover:bg-bg-hover",
              ].join(" ")}
              onClick={() => setTab(value)}
            >
              {t(locale, value === "style" ? "panel.customize" : value === "code" ? "panel.code" : "panel.download")}
            </button>
          ))}
        </div>

        {tab === "style" && (
        <>
        <section class="border-t border-border px-4 py-3">
          <h3 class="text-small font-semibold text-text">{t(locale, "panel.customize")}</h3>
          <div class="mt-2 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              class="h-6 w-6 rounded-full border border-border text-caption text-tertiary focus-ring"
              aria-label="Auto"
              onClick={() => setColor("")}
            >
              A
            </button>
            {SWATCHES.map((swatch) => (
              <button
                key={swatch}
                type="button"
                class="h-6 w-6 rounded-full border border-border focus-ring"
                style={{ background: swatch }}
                aria-label={swatch}
                onClick={() => setColor(swatch)}
              />
            ))}
            <input
              type="text"
              value={color.replace(/^var\(--[^)]+\)$/, "")}
              placeholder="#18181b"
              aria-label={t(locale, "panel.color")}
              class="h-7 w-24 rounded-control border border-border-strong bg-bg px-2 font-mono text-caption text-text outline-none focus:border-accent"
              onInput={(event) => {
                const value = (event.target as HTMLInputElement).value.trim();
                setColor(value ? (value.startsWith("#") ? value : `#${value}`) : "");
              }}
            />
          </div>

          <div class="mt-3 grid gap-2 text-caption text-secondary">
            <label class="flex items-center gap-2">
              <span class="w-16">{t(locale, "panel.size")}</span>
              <input
                type="range"
                min={8}
                max={96}
                value={size}
                onInput={(event) => setSize(Number((event.target as HTMLInputElement).value))}
                class="h-5 flex-1 accent-[var(--accent)]"
              />
              <span class="w-12 text-right font-mono text-text">{size}px</span>
            </label>
            {strokeIcon && (
              <label class="flex items-center gap-2">
                <span class="w-16">{t(locale, "panel.strokeWidth")}</span>
                <input
                  type="range"
                  min={0.5}
                  max={4}
                  step={0.25}
                  value={strokeWidth ?? 2}
                  onInput={(event) => setStrokeWidth(Number((event.target as HTMLInputElement).value))}
                  class="h-5 flex-1 accent-[var(--accent)]"
                />
                <span class="w-12 text-right font-mono text-text">{strokeWidth ?? 2}</span>
              </label>
            )}
            <div class="flex items-center gap-1">
              <button type="button" class="rounded-control border border-border px-2 py-1 u-hover hover:bg-bg-hover focus-ring" aria-pressed={flipH} onClick={() => setFlipH(!flipH)}>
                ↔ {t(locale, "panel.flipH")}
              </button>
              <button type="button" class="rounded-control border border-border px-2 py-1 u-hover hover:bg-bg-hover focus-ring" aria-pressed={flipV} onClick={() => setFlipV(!flipV)}>
                ↕ {t(locale, "panel.flipV")}
              </button>
              <button
                type="button"
                class="rounded-control border border-border px-2 py-1 u-hover hover:bg-bg-hover focus-ring"
                onClick={() => setRotate(((rotate + 90) % 360) as 0 | 90 | 180 | 270)}
              >
                ↻ {rotate}°
              </button>
            </div>
          </div>
        </section>

        <section class="border-t border-border px-4 py-3">
          <div class="flex items-center justify-between">
            <h3 class="text-small font-semibold text-text">{t(locale, "panel.naming")}</h3>
            <div class="segmented">
              {(["kebab", "camel", "pascal"] as NameCase[]).map((value) => (
                <button
                  key={value}
                  type="button"
                  class="segmented__option u-hover"
                  aria-pressed={settings.value.naming === value}
                  onClick={() => updateSettings({ naming: value })}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>
        </section>
        </>
        )}

        {tab === "code" && (
        <section class="border-t border-border px-4 py-3">
          <div class="flex items-center justify-between">
            <h3 class="text-small font-semibold text-text">{t(locale, "panel.code")}</h3>
            <button
              type="button"
              class="inline-flex h-7 items-center gap-1 rounded-control px-2 text-caption text-secondary u-hover hover:bg-bg-hover focus-ring"
              onClick={() => {
                void copyText(formatted.code).then((ok) => ok && showToast(`${labelFor(format)} · ${icon.name}`));
              }}
            >
              {t(locale, "actions.copy")}
            </button>
          </div>
          <pre class="mt-2 max-h-56 min-w-0 overflow-auto rounded-cell border border-border bg-bg-subtle p-3 font-mono text-code text-text"><code dangerouslySetInnerHTML={{ __html: highlighted }} /></pre>
          <p class="mt-1 font-mono text-caption text-tertiary">{formatted.filename}</p>
        </section>
        )}

        {tab === "download" && (
        <section class="border-t border-border px-4 py-3">
          <h3 class="text-small font-semibold text-text">{t(locale, "panel.download")}</h3>
          <div class="mt-2 flex flex-wrap gap-2">
            <button type="button" class="rounded-control border border-border-strong px-2 py-1 text-small text-text u-hover hover:bg-bg-hover focus-ring" onClick={() => downloadSvg(icon, customize)}>
              SVG
            </button>
            {[1, 2, 4].map((scale) => (
              <button
                key={scale}
                type="button"
                class="rounded-control border border-border-strong px-2 py-1 text-small text-text u-hover hover:bg-bg-hover focus-ring"
                onClick={() => void downloadPng(icon, icon.width * scale, customize)}
              >
                PNG {scale}x
              </button>
            ))}
            <button type="button" class="rounded-control border border-border-strong px-2 py-1 text-small text-text u-hover hover:bg-bg-hover focus-ring" onClick={downloadComponent}>
              {t(locale, "panel.component")}
            </button>
            <button
              type="button"
              class="rounded-control border border-border-strong px-2 py-1 text-small text-text u-hover hover:bg-bg-hover focus-ring"
              onClick={() => {
                const px = window.prompt("PNG size (px)", String(icon.width * 4));
                if (px) void downloadPng(icon, Math.max(8, Math.min(2048, Number(px) || 256)), customize);
              }}
            >
              {t(locale, "panel.custom")}
            </button>
          </div>
        </section>
        )}

        {props.similar.length > 0 && (
          <section class="border-t border-border px-4 py-3">
            <h3 class="text-small font-semibold text-text">{t(locale, "panel.similar")}</h3>
            <div class="mt-2 flex flex-wrap gap-1">
              {props.similar.slice(0, 24).map((item) => (
                <button
                  key={item.name}
                  type="button"
                  class="icon-tile u-hover"
                  data-density="s"
                  title={item.name}
                  aria-label={item.name}
                  onClick={() => props.onOpenSimilar?.(item.prefix, item.name)}
                >
                  <svg width="20" height="20" viewBox={`0 0 ${item.width} ${item.height}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: item.body }} />
                </button>
              ))}
            </div>
          </section>
        )}

        {sameName.length > 0 && (
          <section class="border-t border-border px-4 py-3">
            <h3 class="text-small font-semibold text-text">{t(locale, "panel.sameName")}</h3>
            <div class="mt-2 flex flex-wrap gap-1.5">
              {sameName.map((item) => (
                <a
                  key={item.prefix}
                  href={localePath(locale, `/icons/${item.prefix}/${icon.name}`)}
                  class="rounded-control border border-border px-2 py-0.5 text-caption text-secondary u-hover hover:bg-bg-hover focus-ring"
                >
                  {item.label}
                </a>
              ))}
            </div>
          </section>
        )}

        {variant === "overlay" && (
        <section class="border-t border-border px-4 py-3">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-small font-semibold text-text">{t(locale, "panel.license")}</h3>
            {collection.license.url ? (
              <a href={collection.license.url} target="_blank" rel="noopener noreferrer" class="rounded-control text-caption text-accent u-hover hover:underline focus-ring">
                {collection.license.spdx || collection.license.title} ↗
              </a>
            ) : (
              <span class="text-caption text-secondary">{collection.license.title}</span>
            )}
          </div>
          <p class="mt-1 text-caption text-tertiary">
            {collection.name} · {collection.author.name}
            {collection.total > 0 && ` · ${collection.total.toLocaleString("en-US")} icons`}
          </p>
          <button type="button" class="mt-2 rounded-control text-caption text-secondary u-hover hover:text-text focus-ring" onClick={copyAttribution}>
            {t(locale, "panel.attribution")} →
          </button>
        </section>
        )}
      </div>
    </div>
  );
}
