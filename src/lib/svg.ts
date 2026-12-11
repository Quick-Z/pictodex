export interface IconSource {
  body: string;
  width?: number;
  height?: number;
}

export interface SvgOptions {
  width?: number | string;
  height?: number | string;
  color?: string;
  /** Add a stable class for sprite/JS consumers. */
  className?: string;
  ariaLabel?: string;
  title?: string;
}

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * Wrap an iconify `body` in a full <svg>. The body already carries its own
 * fill/stroke attributes, so we never touch them here — customisation is
 * applied by the copy-format layer (lib/formats) in M2.
 */
export function buildSvg(
  icon: IconSource,
  defaultWidth: number,
  defaultHeight: number,
  options: SvgOptions = {},
): string {
  const width = icon.width ?? defaultWidth;
  const height = icon.height ?? defaultHeight;
  const attrs = [
    `xmlns="${SVG_NS}"`,
    `width="${options.width ?? width}"`,
    `height="${options.height ?? height}"`,
    `viewBox="0 0 ${width} ${height}"`,
  ];
  if (options.color) attrs.push(`color="${options.color}"`);
  if (options.className) attrs.push(`class="${options.className}"`);
  if (options.ariaLabel) {
    attrs.push(`role="img"`, `aria-label="${escapeXml(options.ariaLabel)}"`);
  } else {
    attrs.push(`aria-hidden="true"`);
  }
  const title = options.title
    ? `<title>${escapeXml(options.title)}</title>`
    : "";
  return `<svg ${attrs.join(" ")}>${title}${icon.body}</svg>`;
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}
