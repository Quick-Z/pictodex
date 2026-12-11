import { describe, expect, it } from "vitest";
import { formatName, slugify, splitName, titleFromName } from "../src/lib/names";

describe("names", () => {
  it("splits kebab, snake, camel and dotted names", () => {
    expect(splitName("arrow-right")).toEqual(["arrow", "right"]);
    expect(splitName("arrow_right")).toEqual(["arrow", "right"]);
    expect(splitName("arrowRight")).toEqual(["arrow", "right"]);
    expect(splitName("arrow.right.2")).toEqual(["arrow", "right", "2"]);
  });

  it("formats names in the three supported cases", () => {
    expect(formatName("arrow-right-2", "kebab")).toBe("arrow-right-2");
    expect(formatName("arrow-right-2", "camel")).toBe("arrowRight2");
    expect(formatName("arrow-right-2", "pascal")).toBe("ArrowRight2");
  });

  it("title-cases icon names for headings", () => {
    expect(titleFromName("arrow-right")).toBe("Arrow Right");
    expect(titleFromName("md-account")).toBe("Md Account");
  });

  it("slugifies categories", () => {
    expect(slugify("UI 24px")).toBe("ui-24px");
    expect(slugify("Brands / Social")).toBe("brands-social");
  });
});
