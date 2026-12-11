/** Shape descriptors shared by the drawing pad and tests. */
export function normalizeGrid(grid: Float64Array, area: number): Uint8Array {
  const cellArea = area / (grid.length || 1);
  let norm = 0;
  for (let i = 0; i < grid.length; i++) {
    grid[i] = (grid[i] ?? 0) / cellArea;
    norm += grid[i]! * grid[i]!;
  }
  norm = Math.sqrt(norm) || 1;
  const out = new Uint8Array(grid.length);
  for (let i = 0; i < grid.length; i++) {
    out[i] = Math.max(0, Math.min(255, Math.round((grid[i]! / norm) * 255)));
  }
  return out;
}

export function cosine(a: Uint8Array, b: Uint8Array): number {
  const length = Math.min(a.length, b.length);
  let dot = 0;
  for (let i = 0; i < length; i++) dot += a[i]! * b[i]!;
  return dot / (255 * 255);
}

export function decodeDescriptor(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
