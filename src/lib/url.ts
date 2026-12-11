export function getParam(name: string): string | null {
  if (typeof window === "undefined") return null;
  return new URL(window.location.href).searchParams.get(name);
}

export function getParams(names: string[]): Record<string, string | null> {
  const params = new URLSearchParams(
    typeof window === "undefined" ? "" : window.location.search,
  );
  return Object.fromEntries(names.map((name) => [name, params.get(name)]));
}

export function setParams(
  patch: Record<string, string | null>,
  mode: "replace" | "push" = "replace",
): void {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  for (const [key, value] of Object.entries(patch)) {
    if (value === null || value === "") url.searchParams.delete(key);
    else url.searchParams.set(key, value);
  }
  const next = `${url.pathname}${url.search}${url.hash}`;
  if (mode === "push") window.history.pushState({}, "", next);
  else window.history.replaceState({}, "", next);
}

export function readList(value: string | null): string[] {
  return value ? value.split(",").map((v) => v.trim()).filter(Boolean) : [];
}
