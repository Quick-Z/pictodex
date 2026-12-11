import type { Customization, IconLike } from "./customize";
import { formatSvg } from "./svg";

/** Full standalone SVG string used by downloads and the preview panel. */
export function buildSvgString(icon: IconLike, c: Customization = {}): string {
  return formatSvg(icon, c);
}
