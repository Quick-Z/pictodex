import type { IconLike } from "./customize";

export function formatIconify(icon: IconLike): string {
  return `${icon.prefix}:${icon.name}`;
}

export function formatUnoCSS(icon: IconLike): string {
  return `i-${icon.prefix}-${icon.name.replace(/[:/]/g, "-")}`;
}

export function formatTailwind(icon: IconLike): string {
  return `icon-[${icon.prefix}--${icon.name.replace(/[:/]/g, "--")}]`;
}

export function formatUnplugin(icon: IconLike): string {
  return `import Icon from "~icons/${icon.prefix}/${icon.name}";`;
}
