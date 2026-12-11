import { customizedBody, type Customization, type IconLike } from "./customize";

export function svgAttributes(icon: IconLike, c: Customization): string {
  const width = c.size ?? icon.width;
  const height = c.size ?? icon.height;
  const attrs = [
    'xmlns="http://www.w3.org/2000/svg"',
    `width="${width}"`,
    `height="${height}"`,
    `viewBox="0 0 ${icon.width} ${icon.height}"`,
  ];
  if (c.color) attrs.push(`color="${c.color}"`);
  return attrs.join(" ");
}

export function formatSvg(icon: IconLike, c: Customization = {}): string {
  return `<svg ${svgAttributes(icon, c)}>${customizedBody(icon, c)}</svg>`;
}

export function formatSymbol(icon: IconLike, c: Customization = {}): string {
  return `<symbol id="${icon.prefix}-${icon.name}" viewBox="0 0 ${icon.width} ${icon.height}">${customizedBody(icon, c)}</symbol>`;
}

export function formatDataUrl(icon: IconLike, c: Customization = {}): string {
  const svg = formatSvg(icon, c);
  return `data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, "%27")}`;
}

export function formatBase64(icon: IconLike, c: Customization = {}): string {
  const svg = formatSvg(icon, c);
  const base64 =
    typeof btoa === "function"
      ? btoa(unescape(encodeURIComponent(svg)))
      : Buffer.from(svg, "utf8").toString("base64");
  return `data:image/svg+xml;base64,${base64}`;
}
