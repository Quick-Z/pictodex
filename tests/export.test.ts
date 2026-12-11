import { describe, expect, it } from "vitest";
import {
  buildExportFiles,
  readSharedBag,
  shareBag,
} from "../src/lib/export/bag";
import type { ChunkIcon } from "../src/lib/types";
import type { Customization } from "../src/lib/formats/customize";

const icons: { prefix: string; icon: ChunkIcon }[] = [
  {
    prefix: "lucide",
    icon: {
      name: "arrow-right",
      body: '<path fill="none" stroke="currentColor" d="M5 12h14"/>',
      width: 24,
      height: 24,
      categories: ["arrows"],
    },
  },
  {
    prefix: "mdi",
    icon: {
      name: "home",
      body: '<path fill="currentColor" d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z"/>',
      width: 24,
      height: 24,
      categories: ["navigation"],
    },
  },
];

describe("bag exports", () => {
  it("writes one svg per icon", () => {
    const files = buildExportFiles(icons, "svg");
    expect(files).toHaveLength(2);
    expect(files[0]!.name).toBe("lucide/arrow-right.svg");
    expect(files[0]!.content).toContain("<svg");
  });

  it("writes component files with the requested naming", () => {
    const files = buildExportFiles(icons, "components", {
      naming: "pascal",
    });
    expect(files[0]!.name).toBe("lucide/ArrowRight.tsx");
    expect(files[0]!.content).toContain("export function ArrowRight");
  });

  it("builds an svg sprite", () => {
    const [file] = buildExportFiles(icons, "sprite");
    expect(file!.name).toBe("sprite.svg");
    expect(file!.content).toContain('id="lucide-arrow-right"');
    expect(file!.content).toContain('id="mdi-home"');
  });

  it("builds iconify JSON grouped by collection", () => {
    const [file] = buildExportFiles(icons, "json");
    const parsed = JSON.parse(file!.content) as {
      collections: Record<string, { icons: Record<string, unknown> }>;
    };
    expect(Object.keys(parsed.collections)).toEqual(["lucide", "mdi"]);
    expect(parsed.collections.lucide!.icons["arrow-right"]).toBeTruthy();
  });
});

describe("share links", () => {
  it("round-trips refs through the hash", () => {
    const refs = ["lucide:arrow-right", "mdi:home"];
    const link = shareBag(refs);
    expect(link).toContain("/bag#");
    const hash = link.slice(link.indexOf("#"));
    expect(readSharedBag(hash)).toEqual(refs);
  });

  it("ignores invalid hashes", () => {
    expect(readSharedBag("#not-base64")).toEqual([]);
  });
});
