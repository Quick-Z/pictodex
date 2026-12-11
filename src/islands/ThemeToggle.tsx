import { useEffect, useState } from "preact/hooks";

export type ThemePref = "light" | "dark" | "system";

const STORAGE_KEY = "pictodex:theme";

export function resolveTheme(pref: ThemePref): "light" | "dark" {
  if (pref !== "system") return pref;
  return typeof window !== "undefined" &&
    window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

interface Props {
  labels: Record<ThemePref, string>;
  icons: Record<ThemePref, string>;
}

/**
 * Theme switch island. The <html> attribute is set by the blocking inline
 * script in BaseLayout before first paint; this component only syncs state.
 */
export default function ThemeToggle({ labels, icons }: Props) {
  const [pref, setPref] = useState<ThemePref>("system");

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY) as ThemePref | null;
    if (saved === "light" || saved === "dark" || saved === "system") {
      setPref(saved);
    }
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if ((localStorage.getItem(STORAGE_KEY) ?? "system") === "system") {
        document.documentElement.dataset.theme = resolveTheme("system");
      }
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  const cycle = () => {
    const next: ThemePref =
      pref === "light" ? "dark" : pref === "dark" ? "system" : "light";
    setPref(next);
    localStorage.setItem(STORAGE_KEY, next);
    document.documentElement.dataset.theme = resolveTheme(next);
    document.documentElement.dataset.themePref = next;
  };

  return (
    <button
      type="button"
      onClick={cycle}
      class="inline-flex h-8 w-8 items-center justify-center rounded-control border border-transparent text-secondary u-hover hover:bg-bg-hover hover:text-text focus-ring"
      aria-label={`${labels[pref]}`}
      title={labels[pref]}
      data-theme-toggle
    >
      <span
        aria-hidden="true"
        class="inline-flex [&_svg]:h-4 [&_svg]:w-4"
        dangerouslySetInnerHTML={{ __html: icons[pref] }}
      />
    </button>
  );
}
