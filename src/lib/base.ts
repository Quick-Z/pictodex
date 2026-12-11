/**
 * Base-path helpers. GitHub Project Pages serve the site from /<repo>/, so all
 * internal, data and asset URLs go through these helpers. Locally BASE_URL is
 * "/" and every helper is a no-op.
 */
const raw =
  (typeof import.meta !== "undefined" && import.meta.env?.BASE_URL) || "/";

export const BASE_URL = raw.endsWith("/") ? raw.slice(0, -1) : raw;

export function withBase(path: string): string {
  if (!path.startsWith("/")) return path;
  if (!BASE_URL) return path;
  return `${BASE_URL}${path}`;
}

export function asset(path: string): string {
  return withBase(path.startsWith("/") ? path : `/${path}`);
}
