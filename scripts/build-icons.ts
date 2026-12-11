import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Minimal PNG writer so the repo does not need a canvas dependency. */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

function encodePng(width: number, height: number, pixels: Uint8Array): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // bit depth
  header[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    Buffer.from(pixels.buffer, y * width * 4, width * 4).copy(
      raw,
      y * (width * 4 + 1) + 1,
    );
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function roundedRect(
  pixels: Uint8Array,
  width: number,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  color: [number, number, number, number],
): void {
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const dx = Math.min(px, w - 1 - px);
      const dy = Math.min(py, h - 1 - py);
      if (dx < radius && dy < radius) {
        const ox = radius - dx;
        const oy = radius - dy;
        if (ox * ox + oy * oy > radius * radius) continue;
      }
      const index = ((y + py) * width + (x + px)) * 4;
      const alpha = color[3] / 255;
      pixels[index] = Math.round(color[0] * alpha + pixels[index]! * (1 - alpha));
      pixels[index + 1] = Math.round(color[1] * alpha + pixels[index + 1]! * (1 - alpha));
      pixels[index + 2] = Math.round(color[2] * alpha + pixels[index + 2]! * (1 - alpha));
      pixels[index + 3] = Math.min(255, Math.round(color[3] + pixels[index + 3]! * (1 - alpha)));
    }
  }
}

function makeIcon(size: number): Buffer {
  const pixels = new Uint8Array(size * size * 4);
  const pad = Math.round(size * 0.1);
  roundedRect(pixels, size, 0, 0, size, size, Math.round(size * 0.22), [11, 11, 12, 255]);
  const inner = size - pad * 2;
  const gap = Math.round(size * 0.055);
  const cell = Math.floor((inner - gap) / 2);
  const radius = Math.round(cell * 0.22);
  const indigo: [number, number, number, number] = [129, 140, 248, 255];
  roundedRect(pixels, size, pad, pad, cell, cell, radius, indigo);
  roundedRect(pixels, size, pad + cell + gap, pad, cell, cell, radius, [250, 250, 250, 70]);
  roundedRect(pixels, size, pad, pad + cell + gap, cell, cell, radius, [250, 250, 250, 120]);
  roundedRect(pixels, size, pad + cell + gap, pad + cell + gap, cell, cell, radius, [129, 140, 248, 150]);
  // A few opaque accent pixels keep the logo readable at small sizes.
  if (size >= 500) {
    roundedRect(pixels, size, pad + cell + gap, pad + cell + gap, cell, cell, radius, [129, 140, 248, 190]);
  }
  return encodePng(size, size, pixels);
}

const out = join(process.cwd(), "public", "icons");
mkdirSync(out, { recursive: true });
for (const size of [192, 512]) {
  writeFileSync(join(out, `icon-${size}.png`), makeIcon(size));
}
writeFileSync(join(out, "apple-touch-icon.png"), makeIcon(180));
writeFileSync(join(out, "favicon-512.png"), makeIcon(512));
console.log("Wrote PWA icons to public/icons/");
