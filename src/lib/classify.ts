import type { StyleFlag } from "./types";
import { splitName } from "./names";

/**
 * Style detection runs at build time over every icon body (docs › 数据管线 #3).
 * It is intentionally conservative: `palette` metadata is trusted, everything
 * else is inferred from markup.
 */
export function analyzeStyles(
  body: string,
  collectionTags: string[] = [],
  palette = false,
): StyleFlag[] {
  const tags = new Set(collectionTags.map((t) => t.toLowerCase()));
  const styles: StyleFlag[] = [];

  const strokes = /stroke\s*=\s*"(?!none)/i.test(body);
  const fills = /fill\s*=\s*"(?!none)/i.test(body);
  const animated = /<animate(?:Transform|Motion)?\b/i.test(body);
  const duotone =
    tags.has("duotone") ||
    /fill-opacity\s*=\s*"0?\.\d+/i.test(body) ||
    /(?:\bfill\s*=\s*"[^"]+"[^>]*\bopacity\s*=\s*"0?\.\d+)/i.test(body);

  const colors = new Set(
    [...body.matchAll(/(?:fill|stroke)\s*=\s*"(#[0-9a-f]{3,8}|rgba?\([^)]*\)|[a-z]+)"/gi)]
      .map((m) => (m[1] ?? "").toLowerCase())
      .filter(
        (c) => c && c !== "none" && c !== "currentcolor" && c !== "transparent",
      ),
  );

  const colorful = palette || colors.size > 1;

  if (strokes) styles.push("stroke");
  if (fills) styles.push("fill");
  if (duotone) styles.push("duotone");
  if (colorful) styles.push("colorful");
  if (tags.has("pixel")) styles.push("pixel");
  if (animated) styles.push("animated");

  if (styles.length === 0) styles.push("fill");
  return styles;
}

interface CategoryRule {
  slug: string;
  re: RegExp;
}

/** Ordered: specific categories before the catch-all "actions". */
const CATEGORY_RULES: CategoryRule[] = [
  {
    slug: "arrows",
    re: /\b(arrows?|chevrons?|carets?|corner|move|resize|expand|collapse|unfold|swap|transfer|exchange|redo|undo|refresh|rotate|shuffle|repeat|sort|axis)\b/,
  },
  {
    slug: "navigation",
    re: /\b(home|menu|compass|map|location|pin|navigation|route|signpost|direction|gps|globe)\b/,
  },
  {
    slug: "text",
    re: /\b(text|font|type|typography|letter|alphabet|paragraph|align|heading|bold|italic|underline|strikethrough|quote|list|indent|case|wrap|word|spell)\b/,
  },
  {
    slug: "communication",
    re: /\b(mail|message|chat|phone|call|send|inbox|comment|bell|notification|at|mention|support|reply|forward)\b/,
  },
  {
    slug: "media",
    re: /\b(play|pause|stop|skip|volume|music|audio|video|camera|camcorder|cinema|clapperboard|cassette|disc|album|eject|captions|subtitles|boombox|drum|guitar|piano|mic|speaker|headphone|podcast|tv|radio|record|gallery|gif|film|image|photo)\b/,
  },
  {
    slug: "files",
    re: /\b(file|folder|document|archive|zip|pdf|page|clipboard|paper|note|book|save|attachment|import|export)\b/,
  },
  {
    slug: "people",
    re: /\b(user|person|people|account|contact|team|group|avatar|profile|customer|employee|id|baby)\b/,
  },
  {
    slug: "home",
    re: /\b(armchair|sofa|bed|blinds|lamp|bath|door|house|home|window|fan|faucet|shower|toilet|rug|cabinet|fridge|microwave|oven|wall|balcony|chair|desk|table|lamp)\b/,
  },
  {
    slug: "sports",
    re: /\b(ball|basketball|baseball|bowling|boxing|dumbbell|football|golf|tennis|volleyball|workout|run|swim|trophy|medal|treadmill|bike)\b/,
  },
  {
    slug: "science",
    re: /\b(atom|beaker|flask|microscope|telescope|satellite|orbit|radiation|biohazard|test|experiment|planet|droplet|droplets|magnet|dna)\b/,
  },
  {
    slug: "money",
    re: /\b(banknote|coin|coins|currency|dram|ruble|taka|manat|dirham|bitcoin|cash|wallet|credit|payment|dollar|euro|pound|yen|franc|receipt)\b/,
  },
  {
    slug: "tools",
    re: /\b(hammer|wrench|drill|axe|screwdriver|saw|ladder|shovel|pickaxe|toolbox|tool|bolt|nut|construction|anvil|ruler)\b/,
  },
  {
    slug: "weather",
    re: /\b(sun|moon|cloud|rain|snow|wind|storm|thermometer|temperature|umbrella|fog|hail|weather)\b/,
  },
  {
    slug: "devices",
    re: /\b(device|phone|mobile|smartphone|laptop|tablet|desktop|monitor|keyboard|mouse|printer|cpu|chip|server|hard|drive|usb|battery|wifi|bluetooth|router|signal|airplay|cast)\b/,
  },
  {
    slug: "security",
    re: /\b(lock|unlock|key|shield|password|fingerprint|scan|secure|privacy|virus|security)\b/,
  },
  {
    slug: "commerce",
    re: /\b(cart|shopping|bag|store|shop|tag|price|credit|card|wallet|receipt|discount|gift|package|truck|bank|coin|currency|dollar|euro|payment)\b/,
  },
  {
    slug: "charts",
    re: /\b(chart|graph|analytics|trending|trend|stats|statistic|pie|bar)\b/,
  },
  {
    slug: "math",
    re: /\b(plus|minus|equal|divide|multiply|percent|calculator|sigma|infinity|sum|sqrt|math|number|hash)\b/,
  },
  {
    slug: "shapes",
    re: /\b(circle|square|triangle|hexagon|octagon|pentagon|star|polygon|diamond|oval|rectangle|shape)\b/,
  },
  {
    slug: "health",
    re: /\b(heart|pulse|activity|medical|hospital|pill|syringe|stethoscope|dna|health|first|aid|vaccine|brain|bone)\b/,
  },
  {
    slug: "time",
    re: /\b(clock|calendar|timer|hourglass|watch|alarm|schedule|date)\b/,
  },
  {
    slug: "editor",
    re: /\b(edit|pencil|pen|brush|eraser|scissors|crop|layer|palette|color|paint|highlight|marker|ruler)\b/,
  },
  {
    slug: "alerts",
    re: /\b(alert|warning|error|info|help|question|ban|danger|exclamation)\b/,
  },
  {
    slug: "development",
    re: /\b(code|terminal|git|branch|bug|database|api|function|bracket|commit|merge|pull|request|deploy|shell|command)\b/,
  },
  {
    slug: "nature",
    re: /\b(tree|leaf|flower|plant|mountain|forest|garden|sprout|seed|eco|nature)\b/,
  },
  {
    slug: "food",
    re: /\b(coffee|cup|food|drink|pizza|cake|apple|carrot|restaurant|burger|beer|wine|bread|egg|fruit|avocado|bacon|banana|bean|beef|broccoli|cherry|cheese|cookie|croissant|cupcake|donut|dessert|candy|blender|chef|cooking|pot|citrus|cone|bottle|glass)\b/,
  },
  {
    slug: "transport",
    re: /\b(car|bus|train|plane|bike|bicycle|ship|rocket|fuel|taxi|scooter|boat|traffic|truck|van|ambulance|engine|drone|bridge|tunnel|parking)\b/,
  },
  {
    slug: "gaming",
    re: /\b(game|gaming|joystick|controller|dice|dices|trophy|medal|puzzle|chess)\b/,
  },
  {
    slug: "animals",
    re: /\b(cat|dog|bird|birdhouse|doghouse|fish|bug|animal|horse|rabbit|paw|snail|turtle|rat|squirrel|worm|shrimp|bone|bee|butterfly|spider|paw)\b/,
  },
  {
    slug: "business",
    re: /\b(briefcase|building|office|work|company|presentation|target|award|badge|hierarchy|org)\b/,
  },
  {
    slug: "layout",
    re: /\b(layout|grid|column|row|sidebar|panel|window|maximize|minimize|fullscreen|split|frame|dashboard)\b/,
  },
  {
    slug: "actions",
    re: /\b(download|upload|share|copy|paste|cut|trash|delete|remove|add|create|search|filter|settings|toggle|check|close|open)\b/,
  },
];

export const CATEGORY_SLUGS = CATEGORY_RULES.map((r) => r.slug);

/**
 * Heuristic category assignment from the icon name. Iconify's per-collection
 * JSON does not carry per-icon categories, so we derive them at build time and
 * keep the rule set in one place (tested in tests/classify.test.ts).
 */
export function categorize(
  name: string,
  options: { collectionCategory?: string; palette?: boolean } = {},
): string[] {
  const words = splitName(name).join(" ");
  const collectionCategory = (options.collectionCategory ?? "").toLowerCase();
  const found: string[] = [];

  if (
    collectionCategory.includes("brand") ||
    collectionCategory.includes("social")
  ) {
    found.push("brands");
  }
  if (collectionCategory.includes("flag")) found.push("flags");
  if (collectionCategory.includes("emoji")) found.push("emoji");

  for (const rule of CATEGORY_RULES) {
    if (rule.re.test(words) && !found.includes(rule.slug)) {
      found.push(rule.slug);
    }
  }

  if (found.length === 0) found.push("uncategorized");
  return found;
}
