import { describe, expect, it } from "vitest";
import { analyzeStyles, categorize } from "../src/lib/classify";

describe("analyzeStyles", () => {
  it("detects stroke icons", () => {
    const body =
      '<path fill="none" stroke="currentColor" stroke-width="2" d="M5 12h14"/>';
    expect(analyzeStyles(body)).toContain("stroke");
    expect(analyzeStyles(body)).not.toContain("fill");
  });

  it("detects filled icons from currentColor fills", () => {
    const body = '<path fill="currentColor" d="M4 11h12z"/>';
    expect(analyzeStyles(body)).toContain("fill");
    expect(analyzeStyles(body)).not.toContain("stroke");
  });

  it("detects multicolour icons from explicit colour values", () => {
    const body = '<path fill="#ff0000"/><path fill="#00ff00"/>';
    const styles = analyzeStyles(body);
    expect(styles).toContain("colorful");
    expect(styles).toContain("fill");
  });

  it("trusts the palette flag from Iconify metadata", () => {
    expect(analyzeStyles('<path fill="currentColor"/>', [], true)).toContain(
      "colorful",
    );
  });

  it("detects duotone from fill-opacity", () => {
    expect(
      analyzeStyles('<path fill="currentColor" fill-opacity="0.4"/>'),
    ).toContain("duotone");
  });

  it("detects animation elements", () => {
    expect(analyzeStyles('<circle r="4"><animate attributeName="r"/></circle>')).toContain(
      "animated",
    );
  });

  it("falls back to fill when nothing matches", () => {
    expect(analyzeStyles("<path/>")).toEqual(["fill"]);
  });
});

describe("categorize", () => {
  it("matches plural arrow names", () => {
    expect(categorize("arrows-from-axis-horizontal")).toContain("arrows");
    expect(categorize("chevrons-right")).toContain("arrows");
  });

  it("matches several vocabularies", () => {
    expect(categorize("trash-2")).toContain("actions");
    expect(categorize("shopping-cart")).toContain("commerce");
    expect(categorize("cloud-rain")).toContain("weather");
    expect(categorize("git-branch")).toContain("development");
  });

  it("uses the collection category for brands and emoji", () => {
    expect(
      categorize("github", { collectionCategory: "Brands / Social" }),
    ).toContain("brands");
    expect(categorize("grinning", { collectionCategory: "Emoji" })).toContain(
      "emoji",
    );
  });

  it("never returns an empty list", () => {
    expect(categorize("zxqv")).toEqual(["uncategorized"]);
  });

  it("handles names with mixed separators", () => {
    expect(categorize("arrow_right")).toContain("arrows");
    expect(categorize("arrowRight")).toContain("arrows");
  });
});
