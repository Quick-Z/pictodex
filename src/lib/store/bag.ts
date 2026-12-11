import { computed, signal } from "@preact/signals";
import { get, set } from "idb-keyval";

export const BAG_KEY = "pictodex:bag";

export type BagRef = string; // `${prefix}:${name}`

export const bag = signal<BagRef[]>([]);
export const bagReady = signal(false);

export const bagCount = computed(() => bag.value.length);

export function iconRef(prefix: string, name: string): BagRef {
  return `${prefix}:${name}`;
}

export function inBag(prefix: string, name: string): boolean {
  return bag.value.includes(iconRef(prefix, name));
}

export function toggleBag(prefix: string, name: string): boolean {
  const ref = iconRef(prefix, name);
  const exists = bag.value.includes(ref);
  bag.value = exists
    ? bag.value.filter((item) => item !== ref)
    : [...bag.value, ref];
  persistBag();
  return !exists;
}

export function addMany(refs: BagRef[]): void {
  const next = new Set(bag.value);
  for (const ref of refs) next.add(ref);
  bag.value = [...next];
  persistBag();
}

export function removeMany(refs: BagRef[]): void {
  const drop = new Set(refs);
  bag.value = bag.value.filter((ref) => !drop.has(ref));
  persistBag();
}

export function clearBag(): void {
  bag.value = [];
  persistBag();
}

export function parseRef(ref: string): { prefix: string; name: string } {
  const index = ref.indexOf(":");
  return {
    prefix: ref.slice(0, index),
    name: ref.slice(index + 1),
  };
}

export async function hydrateBag(): Promise<void> {
  if (bagReady.value) return;
  try {
    const saved = await get<BagRef[]>(BAG_KEY);
    if (Array.isArray(saved)) bag.value = saved.filter((v) => typeof v === "string");
  } catch {
    /* ignore */
  }
  bagReady.value = true;
}

export function persistBag(): void {
  void set(BAG_KEY, bag.value).catch(() => {});
}
