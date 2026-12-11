import { describe, expect, it } from "vitest";
import { cosine, decodeDescriptor, normalizeGrid } from "../src/lib/shape";

function gridFromLine(): Float64Array {
  const grid = new Float64Array(64);
  for (let x = 0; x < 8; x++) grid[3 * 8 + x] = 100;
  return grid;
}

describe("shape descriptors", () => {
  it("normalises a grid to unit length", () => {
    const descriptor = normalizeGrid(gridFromLine(), 64);
    const norm = Math.sqrt([...descriptor].reduce((sum, v) => sum + v * v, 0));
    expect(norm).toBeGreaterThan(250);
    expect(norm).toBeLessThan(256);
  });

  it("returns identical descriptors for identical grids", () => {
    const a = normalizeGrid(gridFromLine(), 64);
    const b = normalizeGrid(gridFromLine(), 64);
    expect(cosine(a, b)).toBeGreaterThan(0.99);
  });

  it("scores a rotated line lower than itself", () => {
    const a = normalizeGrid(gridFromLine(), 64);
    const rotated = new Float64Array(64);
    for (let y = 0; y < 8; y++) rotated[y * 8 + 3] = 100;
    const b = normalizeGrid(rotated, 64);
    expect(cosine(a, b)).toBeLessThan(cosine(a, a));
  });

  it("decodes base64 descriptors", () => {
    const bytes = new Uint8Array([0, 1, 2, 3, 255]);
    const encoded = btoa(String.fromCharCode(...bytes));
    expect([...decodeDescriptor(encoded)]).toEqual([...bytes]);
  });
});
