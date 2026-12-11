import { isFavoriteCollection, toggleFavoriteCollection } from "../lib/store/favorites";
import { showToast } from "../lib/store/ui";
import { useState } from "preact/hooks";

interface Props {
  prefix: string;
  name: string;
  labelSave: string;
  labelSaved: string;
}

export default function FavoriteButton({ prefix, name, labelSave, labelSaved }: Props) {
  const active = isFavoriteCollection(prefix);
  const [pressed, setPressed] = useState(active);
  return (
    <button
      type="button"
      class="inline-flex h-8 items-center gap-1.5 rounded-control border border-border-strong px-2.5 text-small text-secondary u-hover hover:bg-bg-hover focus-ring"
      aria-pressed={pressed}
      onClick={() => {
        const next = toggleFavoriteCollection(prefix);
        setPressed(next);
        showToast(`${next ? "★" : "☆"} ${name}`);
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill={pressed ? "currentColor" : "none"} stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true">
        <path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"></path>
      </svg>
      <span class="hidden sm:inline">{pressed ? labelSaved : labelSave}</span>
    </button>
  );
}
