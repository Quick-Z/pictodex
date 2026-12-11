import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { drawText, encodePng, measureText, roundedRect, type Rgba } from "./lib/png";

interface Collection {
  prefix: string;
  name: string;
  total: number;
  height: number;
  license: { title: string };
}

const W = 1200;
const H = 630;
const BG: Rgba = [11, 11, 12, 255];
const SUBTLE: Rgba = [20, 20, 22, 255];
const TEXT: Rgba = [250, 250, 250, 255];
const MUTED: Rgba = [138, 138, 147, 255];
const ACCENT: Rgba = [129, 140, 248, 255];

function baseCanvas(): Uint8Array {
  const pixels = new Uint8Array(W * H * 4);
  roundedRect(pixels, W, 0, 0, W, H, 24, BG);
  roundedRect(pixels, W, 40, 40, W - 80, H - 80, 20, SUBTLE);
  roundedRect(pixels, W, 44, 44, W - 88, 2, 0, [129, 140, 248, 90]);
  // Logo mark.
  roundedRect(pixels, W, 76, 82, 24, 24, 6, ACCENT);
  roundedRect(pixels, W, 106, 82, 24, 24, 6, [250, 250, 250, 60]);
  roundedRect(pixels, W, 76, 112, 24, 24, 6, [250, 250, 250, 90]);
  roundedRect(pixels, W, 106, 112, 24, 24, 6, [129, 140, 248, 150]);
  drawText(pixels, W, "PICTODEX", 146, 92, 4, TEXT);
  return pixels;
}

function writeCard(file: string, name: string, subtitle: string): void {
  const pixels = baseCanvas();
  let title = name.toUpperCase();
  const scale = measureText(title, 10) > 1040 ? 8 : 10;
  if (measureText(title, scale) > 1040) {
    while (title.length > 3 && measureText(title, scale) > 1040) {
      title = title.slice(0, -1);
    }
    title = `${title}…`;
  }
  drawText(pixels, W, title, 76, 190, scale, TEXT);
  drawText(pixels, W, subtitle, 76, 320, 5, MUTED);

  // A quiet 8×3 rhythm of tiles as the cover motif.
  for (let index = 0; index < 24; index++) {
    const column = index % 8;
    const row = Math.floor(index / 8);
    const alpha = 12 + ((index * 7) % 30);
    roundedRect(
      pixels,
      W,
      76 + column * 100,
      372 + row * 58,
      40,
      40,
      10,
      [129, 140, 248, alpha],
    );
  }

  drawText(pixels, W, "PICTODEX.DEV", 76, 566, 4, MUTED);
  writeFileSync(file, encodePng(W, H, pixels));
}

const out = join(process.cwd(), "public", "og");
mkdirSync(out, { recursive: true });

const data = JSON.parse(
  readFileSync(join(process.cwd(), "public", "data", "collections.json"), "utf8"),
) as { collections: Collection[] };

writeCard(
  join(out, "default.png"),
  "Find any icon",
  "200+ ICON SETS · SVG · REACT · VUE · SVELTE",
);

for (const collection of data.collections) {
  writeCard(
    join(out, `${collection.prefix}.png`),
    collection.name,
    `${collection.total.toLocaleString("en-US")} ICONS · ${collection.license.title.toUpperCase()} · ${collection.height}PX GRID`,
  );
}

console.log(`Wrote ${data.collections.length + 1} OG images to public/og/`);
