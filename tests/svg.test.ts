import { describe, expect, it } from "vitest";
import { buildSvg, escapeXml } from "../src/lib/svg";

const icon = { body: '<path fill="currentColor" d="M0 0h24v24z"/>' };

describe("buildSvg", () => {
  it("wraps the body with the collection viewBox", () => {
    const svg = buildSvg(icon, 24, 24);
    expect(svg).toContain('viewBox="0 0 24 24"');
    expect(svg).toContain('<path fill="currentColor"');
    expect(svg).toContain('aria-hidden="true"');
  });

  it("uses per-icon dimensions when present", () => {
    const svg = buildSvg({ ...icon, width: 32, height: 16 }, 24, 24);
    expect(svg).toContain('width="32"');
    expect(svg).toContain('height="16"');
    expect(svg).toContain('viewBox="0 0 32 16"');
  });

  it("adds an accessible label when requested", () => {
    const svg = buildSvg(icon, 24, 24, { ariaLabel: "Arrow <right>" });
    expect(svg).toContain('role="img"');
    expect(svg).toContain('aria-label="Arrow &lt;right&gt;"');
  });

  it("escapes XML entities", () => {
    expect(escapeXml(`<&>"'`)).toBe("&lt;&amp;&gt;&quot;&apos;");
  });
});
