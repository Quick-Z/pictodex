/** Customisation shared by every copy format and download (F-IC-03). */
export interface Customization {
  color?: string;
  size?: number;
  strokeWidth?: number;
  flipH?: boolean;
  flipV?: boolean;
  rotate?: 0 | 90 | 180 | 270;
}

export interface IconLike {
  prefix: string;
  name: string;
  body: string;
  width: number;
  height: number;
}

export function transformValue(c: Customization): string {
  const parts: string[] = [];
  if (c.rotate) parts.push(`rotate(${c.rotate} 12 12)`);
  if (c.flipH || c.flipV) {
    parts.push(`scale(${c.flipH ? -1 : 1} ${c.flipV ? -1 : 1})`);
  }
  return parts.join(" ");
}

/** Apply colour, stroke width and flips/rotation to the icon body. */
export function customizedBody(icon: IconLike, c: Customization = {}): string {
  let body = icon.body;

  if (c.color) {
    body = body.replace(/currentColor/g, c.color);
  }

  if (c.strokeWidth !== undefined) {
    body = body.replace(/stroke-width="[^"]*"/g, `stroke-width="${c.strokeWidth}"`);
  }

  const transform = transformValue(c);
  if (transform) {
    // rotate(90 12 12) needs the icon's own centre, not a hardcoded 12.
    const centred = transform.replace(
      /rotate\((\d+) 12 12\)/,
      `rotate($1 ${icon.width / 2} ${icon.height / 2})`,
    );
    body = `<g transform="${centred}">${body}</g>`;
  }

  return body;
}

export function outerSize(icon: IconLike, c: Customization): number {
  return c.size && c.size > 0 ? c.size : icon.width;
}

export function numberOrString(value: number | string | undefined, fallback: number): string {
  return value === undefined ? String(fallback) : String(value);
}
