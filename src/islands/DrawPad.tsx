import { useEffect, useRef, useState } from "preact/hooks";
import { t, type Locale } from "../lib/i18n";
import { shapeIndex } from "../generated/shapes";
import { loadIconsByRef } from "../lib/data.client";
import type { ChunkIcon } from "../lib/types";
import { collections } from "../generated/collections";
import { cosine, decodeDescriptor, normalizeGrid } from "../lib/shape";
import { asset, withBase } from "../lib/base";

interface Props {
  locale: Locale;
  onClose: () => void;
}

interface ShapeFile {
  grid: number;
  prefixes: string[];
  icons: [number, string, string][];
}

interface Hit {
  prefix: string;
  name: string;
  score: number;
}

const CANVAS = 320;

export default function DrawPad({ locale, onClose }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [features, setFeatures] = useState<{
    prefixes: string[];
    icons: [number, string, Uint8Array][];
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [hits, setHits] = useState<Hit[]>([]);
  const [bodies, setBodies] = useState<Map<string, ChunkIcon>>(new Map());
  const [strokes, setStrokes] = useState(0);

  useEffect(() => {
    let cancelled = false;
    fetch(asset(shapeIndex.url), { credentials: "omit" })
      .then((response) => response.json())
      .then((data: ShapeFile) => {
        if (cancelled) return;
        setFeatures({
          prefixes: data.prefixes,
          icons: data.icons.map(([index, name, payload]) => [
            index,
            name,
            decodeDescriptor(payload),
          ]),
        });
        setLoading(false);
      })
      .catch(() => setLoading(false));
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      cancelled = true;
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const canvas = () => canvasRef.current;

  function point(event: PointerEvent): { x: number; y: number } {
    const element = canvas()!;
    const rect = element.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * CANVAS,
      y: ((event.clientY - rect.top) / rect.height) * CANVAS,
    };
  }

  function start(event: PointerEvent) {
    const element = canvas();
    if (!element) return;
    drawing.current = true;
    last.current = point(event);
    element.setPointerCapture(event.pointerId);
  }

  function move(event: PointerEvent) {
    if (!drawing.current) return;
    const element = canvas();
    const context = element?.getContext("2d");
    if (!element || !context || !last.current) return;
    const next = point(event);
    context.strokeStyle = "#000";
    context.lineWidth = 16;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.beginPath();
    context.moveTo(last.current.x, last.current.y);
    context.lineTo(next.x, next.y);
    context.stroke();
    last.current = next;
    setStrokes((count) => count + 1);
  }

  function end() {
    drawing.current = false;
    last.current = null;
  }

  function clear() {
    const element = canvas();
    const context = element?.getContext("2d");
    if (element && context) context.clearRect(0, 0, CANVAS, CANVAS);
    setHits([]);
    setBodies(new Map());
    setStrokes(0);
  }

  function search() {
    const element = canvas();
    if (!element || !features) return;
    const context = element.getContext("2d");
    if (!context) return;
    const { data } = context.getImageData(0, 0, CANVAS, CANVAS);
    const grid = new Float64Array(64);
    for (let y = 0; y < CANVAS; y++) {
      for (let x = 0; x < CANVAS; x++) {
        const alpha = data[(y * CANVAS + x) * 4 + 3]! / 255;
        const cx = Math.min(7, Math.floor((x / CANVAS) * 8));
        const cy = Math.min(7, Math.floor((y / CANVAS) * 8));
        const index = cy * 8 + cx;
        grid[index] = (grid[index] ?? 0) + alpha;
      }
    }
    const descriptor = normalizeGrid(grid, CANVAS * CANVAS);

    const scored: Hit[] = [];
    for (const [prefixIndex, name, feature] of features.icons) {
      const score = cosine(descriptor, feature);
      if (score > 0.35) {
        scored.push({
          prefix: features.prefixes[prefixIndex] ?? "unknown",
          name,
          score,
        });
      }
    }
    scored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    const top = scored.slice(0, 60);
    setHits(top);
    if (top.length) {
      void loadIconsByRef(top.slice(0, 60).map((hit) => ({ prefix: hit.prefix, name: hit.name }))).then(
        (map) => setBodies(map),
      );
    }
  }

  const ready = Boolean(features) && !loading;
  const hint = strokes === 0;

  return (
    <div class="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={t(locale, "search.draw")}>
      <div class="scrim absolute inset-0" onClick={onClose} aria-hidden="true" />
      <div class="relative flex max-h-[90dvh] w-full max-w-5xl flex-col overflow-hidden rounded-panel border border-border bg-bg shadow-[var(--shadow-float)]">
        <div class="flex items-center justify-between border-b border-border px-4 py-3">
          <div>
            <h2 class="text-h2 text-text">{t(locale, "search.draw")}</h2>
            <p class="text-caption text-tertiary">
              {t(locale, "draw.hint")}
            </p>
          </div>
          <button
            type="button"
            class="inline-flex h-8 w-8 items-center justify-center rounded-control text-secondary u-hover hover:bg-bg-hover focus-ring"
            aria-label={t(locale, "actions.close")}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div class="grid min-h-0 flex-1 gap-4 overflow-y-auto p-4 md:grid-cols-[340px_minmax(0,1fr)]">
          <div>
            <canvas
              ref={canvasRef}
              width={CANVAS}
              height={CANVAS}
              class="aspect-square w-full touch-none rounded-panel border border-border-strong bg-white"
              onPointerDown={start}
              onPointerMove={move}
              onPointerUp={end}
              onPointerCancel={end}
              onPointerLeave={end}
              aria-label={t(locale, "draw.canvas")}
            />
            <div class="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                class="inline-flex h-8 items-center rounded-control border border-border-strong px-3 text-small text-text u-hover hover:bg-bg-hover focus-ring"
                onClick={clear}
                disabled={hint}
              >
                {t(locale, "draw.clear")}
              </button>
              <button
                type="button"
                class="inline-flex h-8 items-center rounded-control bg-accent px-3 text-small font-medium text-on-accent u-hover hover:opacity-90 focus-ring disabled:opacity-50"
                onClick={search}
                disabled={!ready || hint}
              >
                {loading ? t(locale, "search.loadingIndex") : t(locale, "draw.search")}
              </button>
              <span class="text-caption text-tertiary">
                {hits.length ? t(locale, "search.results", { n: hits.length }) : ""}
              </span>
            </div>
          </div>

          <div class="min-w-0">
            {hits.length === 0 ? (
              <div class="flex h-40 items-center justify-center rounded-panel border border-dashed border-border text-small text-secondary">
                {hint ? t(locale, "draw.hint") : t(locale, "draw.empty")}
              </div>
            ) : (
              <ul class="grid grid-cols-4 gap-1 sm:grid-cols-6 md:grid-cols-8">
                {hits.slice(0, 60).map((hit) => {
                  const icon = bodies.get(`${hit.prefix}:${hit.name}`);
                  const collection = collections.find((item) => item.prefix === hit.prefix);
                  return (
                    <li key={`${hit.prefix}:${hit.name}`}>
                      <a
                        href={withBase(locale === "zh" ? `/zh/icons/${hit.prefix}/${hit.name}` : `/icons/${hit.prefix}/${hit.name}`)}
                        class="flex min-w-0 flex-col items-center gap-1 rounded-cell px-1 py-2 text-center u-hover hover:bg-bg-subtle focus-ring"
                        title={`${hit.prefix}:${hit.name} · ${Math.round(hit.score * 100)}%`}
                      >
                        <span class="flex h-8 w-8 items-center justify-center">
                          {icon ? (
                            <svg width="24" height="24" viewBox={`0 0 ${icon.width} ${icon.height}`} aria-hidden="true" dangerouslySetInnerHTML={{ __html: icon.body }} />
                          ) : (
                            <span class="h-6 w-6 animate-pulse rounded bg-bg-hover" />
                          )}
                        </span>
                        <span class="w-full truncate text-caption text-text">{hit.name}</span>
                        <span class="w-full truncate text-caption text-tertiary">{collection?.name ?? hit.prefix}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
