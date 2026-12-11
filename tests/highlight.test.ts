import { describe, expect, it } from "vitest";
import { highlight } from "../src/lib/highlight";

describe("highlight", () => {
  it("highlights tags, attributes and strings", () => {
    const html = highlight('<svg width="24"><path d="M0 0"/></svg>', "svg");
    expect(html).toContain('<span class="text-accent">&lt;svg</span>');
    expect(html).toContain('<span class="text-secondary">width</span>');
    expect(html).toContain('<span class="text-syntax-string">&quot;24&quot;</span>');
  });

  it("escapes HTML from the source", () => {
    const html = highlight('const x = "<script>";', "tsx");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("highlights keywords and comments", () => {
    const html = highlight("// note\nexport function Icon() {}", "tsx");
    expect(html).toContain("text-tertiary");
    expect(html).toContain("text-accent");
  });

  it("returns escaped plain text for text formats", () => {
    expect(highlight("<a&b>", "text")).toBe("&lt;a&amp;b&gt;");
  });
});
