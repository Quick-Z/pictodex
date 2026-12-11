const ZH: Record<string, string> = {
  arrows: "箭头",
  navigation: "导航",
  text: "文字",
  communication: "沟通",
  media: "媒体",
  files: "文件",
  people: "人物",
  weather: "天气",
  devices: "设备",
  security: "安全",
  commerce: "商业",
  charts: "图表",
  math: "数学",
  shapes: "形状",
  health: "健康",
  time: "时间",
  editor: "编辑",
  alerts: "提示",
  development: "开发",
  nature: "自然",
  food: "食物",
  transport: "交通",
  gaming: "游戏",
  animals: "动物",
  business: "商务",
  layout: "布局",
  actions: "操作",
  brands: "品牌",
  flags: "旗帜",
  emoji: "表情",
  home: "家居",
  sports: "运动",
  science: "科学",
  money: "货币",
  tools: "工具",
  uncategorized: "其他",
};

export function categoryLabel(slug: string, locale: "en" | "zh"): string {
  if (locale === "zh") return ZH[slug] ?? slug.replace(/-/g, " ");
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function variantLabel(slug: string, locale: "en" | "zh"): string {
  const map: Record<string, [string, string]> = {
    outline: ["Outline", "线性"],
    filled: ["Filled", "填充"],
    fill: ["Fill", "填充"],
    solid: ["Solid", "实心"],
    duotone: ["Duotone", "双色"],
    round: ["Round", "圆角"],
    sharp: ["Sharp", "直角"],
  };
  const entry = map[slug];
  return entry ? entry[locale === "zh" ? 1 : 0] : slug;
}
