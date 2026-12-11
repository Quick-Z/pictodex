import { signal } from "@preact/signals";

export interface ToastMessage {
  id: number;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  duration: number;
}

export const toast = signal<ToastMessage | null>(null);
export const shortcutsOpen = signal(false);
export const online = signal(true);
export const pendingUpdate = signal(false);

let toastTimer: ReturnType<typeof setTimeout> | undefined;
let toastId = 0;

export function showToast(
  message: string,
  options: {
    actionLabel?: string;
    onAction?: () => void;
    duration?: number;
  } = {},
): void {
  toastId += 1;
  toast.value = {
    id: toastId,
    message,
    ...options,
    duration: options.duration ?? 2000,
  };
  announce(message);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.value = null;
  }, toast.value.duration);
}

export function dismissToast(): void {
  toast.value = null;
  clearTimeout(toastTimer);
}

export function announce(message: string): void {
  if (typeof document === "undefined") return;
  const node = document.getElementById("sr-announcer");
  if (node) node.textContent = message;
}

const HISTORY_KEY = "pictodex:search-history";

export function readSearchHistory(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === "string").slice(0, 10)
      : [];
  } catch {
    return [];
  }
}

export function pushSearchHistory(query: string): void {
  const q = query.trim();
  if (!q) return;
  const next = [q, ...readSearchHistory().filter((item) => item !== q)].slice(0, 10);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export function removeSearchHistory(query: string): void {
  const next = readSearchHistory().filter((item) => item !== query);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}
