import { strToU8, zipSync } from "fflate";
import type { ChunkIcon } from "../types";
import type { IconLike } from "../formats/customize";
import { customizedBody } from "../formats/customize";
import { formatSvg } from "../formats/svg";
import { formatIcon } from "../formats";
import { withBase } from "../base";
import type { CopyFormat } from "../store/settings";
import type { NameCase } from "../types";

export type ExportMode = "svg" | "components" | "sprite" | "json";

export interface ExportOptions {
  format?: CopyFormat;
  naming?: NameCase;
}

export interface ExportFile {
  name: string;
  content: string;
}

let workerPromise: Promise<Worker> | null = null;
let requestId = 0;

function getWorker(): Promise<Worker> | null {
  if (typeof Worker === "undefined") return null;
  if (!workerPromise) {
    workerPromise = Promise.resolve(
      new Worker(new URL("../../workers/zip.worker.ts", import.meta.url), {
        type: "module",
      }),
    );
  }
  return workerPromise;
}

async function zip(files: ExportFile[]): Promise<Blob> {
  const instance = await getWorker();
  if (!instance) {
    const entries: Record<string, Uint8Array> = {};
    for (const file of files) entries[file.name] = strToU8(file.content);
    return new Blob([zipSync(entries)], { type: "application/zip" });
  }
  return new Promise<Blob>((resolve) => {
    const id = requestId++;
    const onMessage = (event: MessageEvent) => {
      const message = event.data as { id: number; data: ArrayBuffer };
      if (message.id !== id) return;
      instance.removeEventListener("message", onMessage);
      resolve(new Blob([message.data], { type: "application/zip" }));
    };
    instance.addEventListener("message", onMessage);
    instance.postMessage({ id, files });
  });
}

export function buildExportFiles(
  icons: { prefix: string; icon: ChunkIcon }[],
  mode: ExportMode,
  options: ExportOptions = {},
): ExportFile[] {
  const naming = options.naming ?? "kebab";

  if (mode === "svg") {
    return icons.map(({ prefix, icon }) => ({
      name: `${prefix}/${icon.name}.svg`,
      content: formatSvg({ ...icon, prefix }),
    }));
  }

  if (mode === "components") {
    const format =
      options.format && options.format !== "svg" ? options.format : "react";
    return icons.map(({ prefix, icon }) => {
      const result = formatIcon(format, { ...icon, prefix }, { naming });
      return { name: `${prefix}/${result.filename}`, content: result.code };
    });
  }

  if (mode === "sprite") {
    const symbols = icons
      .map(
        ({ prefix, icon }) =>
          `<symbol id="${prefix}-${icon.name}" viewBox="0 0 ${icon.width} ${icon.height}">${customizedBody({ ...icon, prefix })}</symbol>`,
      )
      .join("\n");
    return [
      {
        name: "sprite.svg",
        content: `<svg xmlns="http://www.w3.org/2000/svg" style="display:none">\n${symbols}\n</svg>`,
      },
    ];
  }

  const grouped: Record<string, Record<string, { body: string; width: number; height: number }>> = {};
  for (const { prefix, icon } of icons) {
    grouped[prefix] ??= {};
    grouped[prefix]![icon.name] = { body: icon.body, width: icon.width, height: icon.height };
  }
  return [
    {
      name: "icons.json",
      content: JSON.stringify(
        {
          version: 1,
          collections: Object.fromEntries(
            Object.entries(grouped).map(([prefix, icons]) => [prefix, { prefix, icons }]),
          ),
        },
        null,
        2,
      ),
    },
  ];
}

export async function exportZip(
  icons: { prefix: string; icon: ChunkIcon }[],
  mode: ExportMode,
  options: ExportOptions = {},
): Promise<{ blob: Blob; filename: string }> {
  const files = buildExportFiles(icons, mode, options);
  const blob = await zip(files);
  const stamp = new Date().toISOString().slice(0, 10);
  return { blob, filename: `icons-${icons.length}-${stamp}.zip` };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function shareBag(refs: string[], locale: "en" | "zh" = "en"): string {
  const json = JSON.stringify(refs);
  const encoded =
    typeof btoa === "function"
      ? btoa(unescape(encodeURIComponent(json)))
          .replace(/\+/g, "-")
          .replace(/\//g, "_")
          .replace(/=+$/, "")
      : encodeURIComponent(json);
  const origin = typeof window !== "undefined" ? window.location.origin : "https://pictodex.dev";
  return `${origin}${withBase(locale === "zh" ? "/zh/bag" : "/bag")}#${encoded}`;
}

export function readSharedBag(hash: string): string[] {
  const raw = hash.replace(/^#/, "");
  if (!raw) return [];
  try {
    const normalized = raw.replace(/-/g, "+").replace(/_/g, "/");
    const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
    const json = decodeURIComponent(escape(atob(padded)));
    const parsed = JSON.parse(json) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === "string" && v.includes(":"))
      : [];
  } catch {
    return [];
  }
}

export function iconFromChunk(icon: ChunkIcon, prefix: string): IconLike {
  return { ...icon, prefix };
}
