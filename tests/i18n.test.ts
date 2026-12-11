import { describe, expect, it } from "vitest";
import {
  localePath,
  localeFromPath,
  otherLocale,
  stripLocale,
  t,
} from "../src/lib/i18n";

describe("i18n", () => {
  it("interpolates placeholders", () => {
    expect(t("en", "collection.icons", { n: "1,632" })).toBe("1,632 icons");
    expect(t("zh", "collection.icons", { n: "1,632" })).toBe("1,632 个图标");
  });

  it("returns the key when missing", () => {
    expect(t("en", "nope.nothing")).toBe("nope.nothing");
  });

  it("builds locale paths without trailing slashes", () => {
    expect(localePath("zh", "/")).toBe("/");
    expect(localePath("zh", "/icons/lucide")).toBe("/icons/lucide");
    expect(localePath("en", "/")).toBe("/en");
    expect(localePath("en", "/icons/lucide")).toBe("/en/icons/lucide");
  });

  it("detects and strips the locale prefix", () => {
    expect(localeFromPath("/en/icons/lucide")).toBe("en");
    expect(localeFromPath("/en")).toBe("en");
    expect(localeFromPath("/icons/lucide")).toBe("zh");
    expect(stripLocale("/en/icons/lucide")).toBe("/icons/lucide");
    expect(stripLocale("/en")).toBe("/");
    expect(stripLocale("/icons")).toBe("/icons");
  });

  it("toggles locales", () => {
    expect(otherLocale("en")).toBe("zh");
    expect(otherLocale("zh")).toBe("en");
  });
});
