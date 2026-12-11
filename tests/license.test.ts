import { describe, expect, it } from "vitest";
import { licenseGroup, licenseLabel } from "../src/lib/license";

describe("licenseGroup", () => {
  it.each(["MIT", "Apache-2.0", "ISC", "BSD-3-Clause", "CC0-1.0"])(
    "treats %s as commercially free without attribution",
    (spdx) => {
      expect(licenseGroup({ spdx, title: spdx })).toBe("free");
    },
  );

  it.each(["CC-BY-4.0", "CC-BY-SA-3.0", "GFDL-1.3"])(
    "treats %s as attribution-required",
    (spdx) => {
      expect(licenseGroup({ spdx, title: spdx })).toBe("attribution");
    },
  );

  it("falls back to other for unknown licenses", () => {
    expect(licenseGroup({ title: "Custom license" })).toBe("other");
    expect(licenseGroup({})).toBe("other");
  });

  it("is case insensitive and prefers spdx", () => {
    expect(licenseGroup({ spdx: "mit", title: "MIT License" })).toBe("free");
  });

  it("exposes a readable label", () => {
    expect(licenseLabel({ spdx: "MIT", title: "MIT License" })).toBe("MIT");
    expect(licenseLabel({ title: "CC BY 4.0" })).toBe("CC BY 4.0");
    expect(licenseLabel({})).toBe("Unknown");
  });
});
