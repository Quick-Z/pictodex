import { useEffect, useRef, useState } from "preact/hooks";
import {
  pushSearchHistory,
  readSearchHistory,
  removeSearchHistory,
} from "../lib/store/ui";
import type { Locale } from "../lib/i18n";

interface Props {
  locale: Locale;
  action: string;
  placeholder: string;
  ariaLabel: string;
}

export default function TopBarSearch({ locale, action, placeholder, ariaLabel }: Props) {
  const [value, setValue] = useState("");
  const [focused, setFocused] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setHistory(readSearchHistory());
  }, [focused]);

  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      if (event.key !== "/" && !((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k")) return;
      const target = event.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
      event.preventDefault();
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener("keydown", focus);
    return () => window.removeEventListener("keydown", focus);
  }, []);

  return (
    <div class="relative w-full">
      <form
        ref={formRef}
        action={action}
        method="get"
        role="search"
        class="relative flex h-10 w-full items-center gap-2 rounded-control border border-border-strong bg-bg-subtle pl-3 pr-2 u-hover focus-within:border-accent"
        onSubmit={(event) => {
          const query = value.trim();
          if (!query) {
            event.preventDefault();
            return;
          }
          pushSearchHistory(query);
        }}
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" class="shrink-0 text-tertiary" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>
        <input
          ref={inputRef}
          type="search"
          name="q"
          value={value}
          onInput={(event) => setValue((event.target as HTMLInputElement).value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 120)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          enterkeyhint="search"
          autocomplete="off"
          spellcheck={false}
          class="min-w-0 flex-1 bg-transparent text-body text-text outline-none placeholder:text-tertiary"
        />
        {value ? (
          <button
            type="button"
            class="inline-flex h-6 w-6 items-center justify-center rounded-control text-tertiary u-hover hover:bg-bg-hover focus-ring"
            aria-label="Clear"
            onClick={() => {
              setValue("");
              inputRef.current?.focus();
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"></path></svg>
          </button>
        ) : (
          <span class="kbd hidden shrink-0 sm:inline-flex" aria-hidden="true">/</span>
        )}
      </form>

      {focused && history.length > 0 && (
        <div class="absolute inset-x-0 top-11 z-50 overflow-hidden rounded-panel border border-border bg-bg shadow-[var(--shadow-popover)]">
          <p class="px-3 py-1.5 text-caption text-tertiary">{locale === "zh" ? "最近搜索" : "Recent searches"}</p>
          <ul>
            {history.map((term) => (
              <li key={term} class="group flex items-center">
                <button
                  type="button"
                  class="flex-1 px-3 py-1.5 text-left text-small text-text u-hover hover:bg-bg-hover focus-ring"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    setValue(term);
                    pushSearchHistory(term);
                    formRef.current?.requestSubmit();
                  }}
                >
                  {term}
                </button>
                <button
                  type="button"
                  class="mr-2 hidden h-6 w-6 items-center justify-center rounded-control text-tertiary group-hover:flex u-hover hover:bg-bg-hover focus-ring"
                  aria-label={`Remove ${term}`}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    removeSearchHistory(term);
                    setHistory(readSearchHistory());
                  }}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
