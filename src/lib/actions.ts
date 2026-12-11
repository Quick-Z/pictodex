import { formatIcon } from "./formats";
import { buildSvgString } from "./formats/build";
import type { Customization, IconLike } from "./formats/customize";
import { settings } from "./store/settings";
import { recordCopied } from "./store/favorites";
import { showToast } from "./store/ui";

export interface ActionIcon extends IconLike {}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export async function copyIcon(
  icon: ActionIcon,
  customize: Customization = {},
  format = settings.value.format,
): Promise<void> {
  const result = formatIcon(format, icon, {
    naming: settings.value.naming,
    customize,
  });
  const zh = typeof document !== "undefined" && document.documentElement.lang.startsWith("zh");
  const ok = await copyText(result.code);
  if (ok) {
    recordCopied(icon.prefix, icon.name);
    showToast(
      zh
        ? `已复制 ${labelFor(format)} · ${icon.prefix}:${icon.name}`
        : `Copied ${labelFor(format)} · ${icon.prefix}:${icon.name}`,
    );
  } else {
    showToast(zh ? "复制失败，已为你选中代码，请按 Ctrl+C" : "Copy failed — code selected, press Ctrl+C", { duration: 4000 });
    const node = document.querySelector<HTMLElement>("aside pre code, pre code");
    if (node) {
      const range = document.createRange();
      range.selectNodeContents(node);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  }
}

export function labelFor(format: string): string {
  const map: Record<string, string> = {
    svg: "SVG",
    symbol: "SVG Symbol",
    dataurl: "Data URL",
    base64: "Base64",
    jsx: "JSX",
    tsx: "TSX",
    react: "React component",
    vue: "Vue component",
    svelte: "Svelte component",
    solid: "Solid component",
    qwik: "Qwik component",
    astro: "Astro component",
    "react-native": "React Native",
    iconify: "Iconify name",
    unocss: "UnoCSS class",
    tailwind: "Tailwind class",
    unplugin: "unplugin-icons import",
  };
  return map[format] ?? format;
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadSvg(icon: ActionIcon, customize: Customization = {}): void {
  const svg = buildSvgString(icon, customize);
  triggerDownload(new Blob([svg], { type: "image/svg+xml" }), `${icon.name}.svg`);
}

export async function downloadPng(
  icon: ActionIcon,
  size = 256,
  customize: Customization = {},
): Promise<void> {
  const svg = buildSvgString(icon, { ...customize, size });
  const blob = new Blob([svg], { type: "image/svg+xml" });
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.decoding = "async";
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("image load failed"));
      image.src = url;
    });
    const canvas =
      typeof OffscreenCanvas !== "undefined"
        ? new OffscreenCanvas(size, size)
        : Object.assign(document.createElement("canvas"), { width: size, height: size });
    const context = canvas.getContext("2d") as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
    context?.drawImage(image, 0, 0, size, size);
    const output =
      canvas instanceof OffscreenCanvas
        ? await canvas.convertToBlob({ type: "image/png" })
        : await new Promise<Blob | null>((resolve) =>
            (canvas as HTMLCanvasElement).toBlob(resolve, "image/png"),
          );
    if (output) {
      triggerDownload(output, `${icon.name}-${size}.png`);
    } else {
      showToast("PNG 导出失败");
    }
  } finally {
    URL.revokeObjectURL(url);
  }
}
