import { formatName } from "../names";
import type { NameCase } from "../types";
import type { CopyFormat } from "../store/settings";
import { type Customization, type IconLike } from "./customize";
import {
  formatAstro,
  formatJsx,
  formatQwik,
  formatReactNative,
  formatSvelte,
  formatVue,
} from "./jsx";
import {
  formatBase64,
  formatDataUrl,
  formatSvg,
  formatSymbol,
} from "./svg";
import {
  formatIconify,
  formatTailwind,
  formatUnoCSS,
  formatUnplugin,
} from "./integration";

export interface FormatResult {
  code: string;
  language: string;
  filename: string;
}

export interface FormatOptions {
  naming: NameCase;
  customize?: Customization;
}

export function formatIcon(
  format: CopyFormat,
  icon: IconLike,
  options: FormatOptions,
): FormatResult {
  const c = options.customize ?? {};
  const kebab = formatName(icon.name, "kebab");
  const pascal = formatName(icon.name, "pascal");
  const fileBase = formatName(icon.name, options.naming);

  switch (format) {
    case "svg":
      return {
        code: formatSvg(icon, c),
        language: "svg",
        filename: `${fileBase}.svg`,
      };
    case "symbol":
      return {
        code: formatSymbol(icon, c),
        language: "svg",
        filename: `${fileBase}.symbol.svg`,
      };
    case "dataurl":
      return {
        code: formatDataUrl(icon, c),
        language: "text",
        filename: `${fileBase}.txt`,
      };
    case "base64":
      return {
        code: formatBase64(icon, c),
        language: "text",
        filename: `${fileBase}.txt`,
      };
    case "jsx":
      return {
        code: formatJsx(icon, c),
        language: "jsx",
        filename: `${pascal}.jsx`,
      };
    case "tsx":
    case "react":
      return {
        code: formatJsx(icon, c, { typescript: true }),
        language: "tsx",
        filename: `${pascal}.tsx`,
      };
    case "solid":
      return {
        code: formatJsx(icon, c, { typescript: true, propsType: "solid" }),
        language: "tsx",
        filename: `${pascal}.tsx`,
      };
    case "qwik":
      return {
        code: formatQwik(icon, c),
        language: "tsx",
        filename: `${pascal}.tsx`,
      };
    case "vue":
      return {
        code: formatVue(icon, c),
        language: "vue",
        filename: `${pascal}.vue`,
      };
    case "svelte":
      return {
        code: formatSvelte(icon, c),
        language: "svelte",
        filename: `${pascal}.svelte`,
      };
    case "astro":
      return {
        code: formatAstro(icon, c),
        language: "astro",
        filename: `${pascal}.astro`,
      };
    case "react-native":
      return {
        code: formatReactNative(icon, c),
        language: "tsx",
        filename: `${pascal}.tsx`,
      };
    case "iconify":
      return {
        code: formatIconify(icon),
        language: "text",
        filename: `${fileBase}.txt`,
      };
    case "unocss":
      return {
        code: formatUnoCSS(icon),
        language: "html",
        filename: `${kebab}.txt`,
      };
    case "tailwind":
      return {
        code: formatTailwind(icon),
        language: "html",
        filename: `${kebab}.txt`,
      };
    case "unplugin":
      return {
        code: formatUnplugin(icon),
        language: "ts",
        filename: `${pascal}.ts`,
      };
    default:
      return {
        code: formatSvg(icon, c),
        language: "svg",
        filename: `${fileBase}.svg`,
      };
  }
}

export function iconFilename(
  icon: IconLike,
  naming: NameCase,
  extension: string,
): string {
  return `${formatName(icon.name, naming)}.${extension}`;
}

export { customizedBody, type Customization, type IconLike } from "./customize";
export { buildSvgString } from "./build";
