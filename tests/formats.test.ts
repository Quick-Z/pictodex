import { describe, expect, it } from "vitest";
import { formatIcon } from "../src/lib/formats";
import { customizedBody, type IconLike } from "../src/lib/formats/customize";
import { formatDataUrl, formatSvg, formatSymbol } from "../src/lib/formats/svg";

const icon: IconLike = {
  prefix: "lucide",
  name: "arrow-right",
  width: 24,
  height: 24,
  body: '<path fill="none" stroke="currentColor" stroke-width="2" d="M5 12h14"/>',
};

describe("customizedBody", () => {
  it("replaces currentColor", () => {
    expect(customizedBody(icon, { color: "#ff0000" })).toContain('stroke="#ff0000"');
  });

  it("overrides stroke width", () => {
    expect(customizedBody(icon, { strokeWidth: 1.5 })).toContain('stroke-width="1.5"');
  });

  it("wraps body in a transform group", () => {
    const body = customizedBody(icon, { flipH: true, rotate: 90 });
    expect(body.startsWith("<g transform=")).toBe(true);
    expect(body).toContain("rotate(90 12 12)");
    expect(body).toContain("scale(-1 1)");
  });
});

describe("svg formats", () => {
  it("builds a standalone svg with custom size", () => {
    const svg = formatSvg(icon, { size: 48 });
    expect(svg).toContain('width="48"');
    expect(svg).toContain('viewBox="0 0 24 24"');
    expect(svg.startsWith("<svg")).toBe(true);
  });

  it("builds a symbol", () => {
    const symbol = formatSymbol(icon);
    expect(symbol).toContain('id="lucide-arrow-right"');
    expect(symbol.startsWith("<symbol")).toBe(true);
  });

  it("builds data urls and base64", () => {
    expect(formatDataUrl(icon)).toMatch(/^data:image\/svg\+xml,/);
  });
});

describe("component formats", () => {
  it("converts attributes to camelCase for React", () => {
    const { code, filename } = formatIcon("react", icon, { naming: "pascal" });
    expect(code).toContain("strokeWidth");
    expect(code).toContain("export function ArrowRight");
    expect(filename).toBe("ArrowRight.tsx");
  });

  it("builds Vue single-file components", () => {
    const { code } = formatIcon("vue", icon, { naming: "kebab" });
    expect(code).toContain("<script setup lang=\"ts\">");
    expect(code).toContain("<template>");
  });

  it("builds Svelte, Solid, Qwik, Astro and RN variants", () => {
    expect(formatIcon("svelte", icon, { naming: "kebab" }).code).toContain("$props()");
    expect(formatIcon("solid", icon, { naming: "kebab" }).code).toContain("solid-js");
    expect(formatIcon("qwik", icon, { naming: "kebab" }).code).toContain("@builder.io/qwik");
    expect(formatIcon("astro", icon, { naming: "kebab" }).code).toContain("Astro.props");
    const rn = formatIcon("react-native", icon, { naming: "kebab" }).code;
    expect(rn).toContain("react-native-svg");
    expect(rn).toContain("<Path");
  });

  it("returns integration snippets", () => {
    expect(formatIcon("iconify", icon, { naming: "kebab" }).code).toBe("lucide:arrow-right");
    expect(formatIcon("unocss", icon, { naming: "kebab" }).code).toBe("i-lucide-arrow-right");
    expect(formatIcon("tailwind", icon, { naming: "kebab" }).code).toBe("icon-[lucide--arrow-right]");
    expect(formatIcon("unplugin", icon, { naming: "kebab" }).code).toContain("~icons/lucide/arrow-right");
  });

  it("honours naming case in file names", () => {
    expect(formatIcon("svg", icon, { naming: "camel" }).filename).toBe("arrowRight.svg");
    expect(formatIcon("svg", icon, { naming: "pascal" }).filename).toBe("ArrowRight.svg");
  });
});
