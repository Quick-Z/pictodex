import { describe, expect, it } from "vitest";
import {
  highlightRanges,
  matchesQuery,
  parseQuery,
  scoreIcon,
  type SearchableIcon,
} from "../src/lib/search/query";

const icon = (name: string, text = ""): SearchableIcon => ({
  prefix: "lucide",
  name,
  text: `${name.replace(/-/g, " ")} ${text}`.toLowerCase(),
});

describe("parseQuery", () => {
  it("parses prefixes, suffixes, exact terms and exclusions", () => {
    const query = parseQuery("^arrow right$ 'move !left");
    expect(query.terms).toEqual([
      { value: "arrow", mode: "prefix", raw: "^arrow" },
      { value: "right", mode: "suffix", raw: "right$" },
      { value: "move", mode: "exact", raw: "'move" },
    ]);
    expect(query.excluded).toEqual(["left"]);
  });

  it("parses backtick OR groups", () => {
    const query = parseQuery("`trash delete`");
    expect(query.orGroups).toEqual([["trash", "delete"]]);
  });

  it("treats multiple spaces as AND", () => {
    const query = parseQuery("arrow  right");
    expect(query.terms.map((term) => term.value)).toEqual(["arrow", "right"]);
  });
});

describe("matchesQuery", () => {
  it("requires every term", () => {
    const query = parseQuery("arrow right");
    expect(matchesQuery(icon("arrow-right"), query)).toBe(true);
    expect(matchesQuery(icon("arrow-left"), query)).toBe(false);
  });

  it("supports exclusions", () => {
    const query = parseQuery("arrow !left");
    expect(matchesQuery(icon("arrow-right"), query)).toBe(true);
    expect(matchesQuery(icon("arrow-left"), query)).toBe(false);
  });

  it("supports OR groups", () => {
    const query = parseQuery("`trash delete`");
    expect(matchesQuery(icon("trash-2"), query)).toBe(true);
    expect(matchesQuery(icon("delete"), query)).toBe(true);
    expect(matchesQuery(icon("house"), query)).toBe(false);
  });

  it("matches synonyms stored in the haystack", () => {
    const query = parseQuery("删除");
    expect(matchesQuery(icon("trash-2", "删除 垃圾桶"), query)).toBe(true);
  });
});

describe("scoring and highlighting", () => {
  it("ranks exact names first", () => {
    const query = parseQuery("trash");
    expect(scoreIcon(icon("trash"), query)).toBeGreaterThan(
      scoreIcon(icon("trash-2"), query),
    );
    expect(scoreIcon(icon("trash-2"), query)).toBeGreaterThan(
      scoreIcon(icon("trash-can-outline"), query),
    );
  });

  it("returns highlight ranges", () => {
    const query = parseQuery("arrow");
    expect(highlightRanges("arrow-right", query)).toEqual([[0, 5]]);
    expect(highlightRanges("left-arrow-right", query)).toEqual([[5, 10]]);
  });
});
