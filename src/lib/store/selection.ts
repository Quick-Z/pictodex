import { signal } from "@preact/signals";
import type { ChunkIcon } from "../types";
import { iconRef } from "./bag";

export interface ActiveIcon {
  prefix: string;
  name: string;
}

export const activeIcon = signal<ActiveIcon | null>(null);
/** Current filtered result order (for previous/next within the list). */
export const resultOrder = signal<string[]>([]);
export const panelContext = signal<{ prefix: string; collection: string } | null>(null);

const memory = new Map<string, ChunkIcon>();
let version = 0;
export const iconVersion = signal(0);

export function rememberIcons(prefix: string, icons: ChunkIcon[]): void {
  for (const icon of icons) memory.set(`${prefix}:${icon.name}`, icon);
  version++;
  iconVersion.value = version;
}

export function rememberIcon(prefix: string, icon: ChunkIcon): void {
  memory.set(`${prefix}:${icon.name}`, icon);
}

export function recallIcon(prefix: string, name: string): ChunkIcon | undefined {
  return memory.get(iconRef(prefix, name));
}

export function allRemembered(prefix: string): ChunkIcon[] {
  const out: ChunkIcon[] = [];
  for (const [key, icon] of memory) {
    if (key.startsWith(`${prefix}:`)) out.push(icon);
  }
  return out;
}

export function openPanel(prefix: string, name: string, push = true): void {
  activeIcon.value = { prefix, name };
  if (push && typeof window !== "undefined") {
    const url = new URL(window.location.href);
    url.searchParams.set("icon", name);
    window.history.pushState({ panel: true }, "", url);
  }
}

export function closePanel(push = false): void {
  activeIcon.value = null;
  if (typeof window !== "undefined") {
    const url = new URL(window.location.href);
    url.searchParams.delete("icon");
    if (push) window.history.pushState({}, "", url);
    else window.history.replaceState({}, "", url);
  }
}

export function stepPanel(direction: 1 | -1): void {
  const current = activeIcon.value;
  const order = resultOrder.value;
  if (!current || order.length === 0) return;
  const index = order.indexOf(iconRef(current.prefix, current.name));
  if (index < 0) return;
  const nextRef = order[(index + direction + order.length) % order.length];
  if (!nextRef) return;
  const split = nextRef.indexOf(":");
  openPanel(nextRef.slice(0, split), nextRef.slice(split + 1), true);
}
