import { customizedBody, type Customization, type IconLike } from "./customize";
import { formatName } from "../names";
import type { NameCase } from "../types";

export function toCamelAttribute(name: string): string {
  if (name === "class") return "className";
  if (name.startsWith("data-") || name.startsWith("aria-")) return name;
  if (name === "xlink:href") return "xlinkHref";
  if (name === "xmlns:xlink") return "xmlnsXlink";
  if (name.startsWith("xmlns")) return name;
  return name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
}

const VOID_TAGS =
  "path|circle|rect|line|polyline|polygon|ellipse|stop|use|image|feGaussianBlur";

export function toJsx(body: string): string {
  let out = body;
  // camelCase attributes (avoid touching text content by anchoring on tags).
  out = out.replace(/<([a-zA-Z][\w:-]*)([^<>]*?)(\/?)>/g, (_match, tag: string, attrs: string, slash: string) => {
    const converted = attrs.replace(
      /\s([a-zA-Z_:][\w:.-]*)=/g,
      (_m, name: string) => ` ${toCamelAttribute(name)}=`,
    );
    return `<${tag}${converted}${slash}>`;
  });
  // Self-closing element children-free tags.
  out = out.replace(
    new RegExp(`<(${VOID_TAGS})(\\s[^<>]*?)(?<!/)>`, "g"),
    "<$1$2 />",
  );
  return out;
}

export function componentName(icon: IconLike, naming: NameCase): string {
  const base = formatName(icon.name, naming === "kebab" ? "pascal" : naming);
  if (naming === "kebab") return base;
  return base;
}

export function pascalName(icon: IconLike): string {
  return formatName(icon.name, "pascal");
}

interface JsxOptions {
  typescript?: boolean;
  propsType?: "react" | "solid";
}

export function formatJsx(
  icon: IconLike,
  c: Customization,
  options: JsxOptions = {},
): string {
  const name = pascalName(icon);
  const body = toJsx(customizedBody(icon, c));
  const width = c.size ?? icon.width;
  const height = c.size ?? icon.height;
  const attrs = `xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${icon.width} ${icon.height}"`;

  if (options.propsType === "solid") {
    return `import type { Component, JSX } from "solid-js";

export const ${name}: Component<JSX.SvgSVGAttributes<SVGSVGElement>> = (props) => (
  <svg ${attrs} {...props}>
    ${body}
  </svg>
);

export default ${name};
`;
  }

  if (options.typescript) {
    return `import type { SVGProps } from "react";

export function ${name}(props: SVGProps<SVGSVGElement>) {
  return (
    <svg ${attrs} {...props}>
      ${body}
    </svg>
  );
}

export default ${name};
`;
  }

  return `export function ${name}(props) {
  return (
    <svg ${attrs} {...props}>
      ${body}
    </svg>
  );
}

export default ${name};
`;
}

export function formatQwik(icon: IconLike, c: Customization): string {
  const name = pascalName(icon);
  const body = toJsx(customizedBody(icon, c));
  const width = c.size ?? icon.width;
  const height = c.size ?? icon.height;
  return `import { component$ } from "@builder.io/qwik";

export default component$(() => (
  <svg xmlns="http://www.w3.org/2000/svg" width={${width}} height={${height}} viewBox="0 0 ${icon.width} ${icon.height}">
    ${body}
  </svg>
));

export { ${name} };
`;
}

export function formatAstro(icon: IconLike, c: Customization): string {
  const body = customizedBody(icon, c);
  const width = c.size ?? icon.width;
  const height = c.size ?? icon.height;
  return `---
interface Props {
  size?: number;
  class?: string;
}
const { size = ${width}, class: className } = Astro.props;
---

<svg
  xmlns="http://www.w3.org/2000/svg"
  width={size}
  height={(size / ${icon.width}) * ${icon.height}}
  viewBox="0 0 ${icon.width} ${icon.height}"
  class={className}
  aria-hidden="true"
>
  ${body}
</svg>
`;
}

export function formatSvelte(icon: IconLike, c: Customization): string {
  const body = customizedBody(icon, c);
  const width = c.size ?? icon.width;
  const height = c.size ?? icon.height;
  return `<script lang="ts">
  let { size = ${width}, ...rest }: { size?: number } & Record<string, unknown> = $props();
</script>

<svg
  xmlns="http://www.w3.org/2000/svg"
  width={size}
  height={(size / ${icon.width}) * ${icon.height}}
  viewBox="0 0 ${icon.width} ${icon.height}"
  {...rest}
>
  ${body}
</svg>
`;
}

const RN_COMPONENTS: Record<string, string> = {
  path: "Path",
  circle: "Circle",
  rect: "Rect",
  line: "Line",
  polyline: "Polyline",
  polygon: "Polygon",
  ellipse: "Ellipse",
  g: "G",
  defs: "Defs",
  lineargradient: "LinearGradient",
  radialgradient: "RadialGradient",
  stop: "Stop",
  clippath: "ClipPath",
  mask: "Mask",
  use: "Use",
};

export function formatReactNative(icon: IconLike, c: Customization): string {
  const body = customizedBody(icon, c);
  const used = new Set<string>();
  let converted = body.replace(/<([a-zA-Z][\w:-]*)([^<>]*?)(\/?)>/g, (_m, tag: string, attrs: string, slash: string) => {
    const component = RN_COMPONENTS[tag.toLowerCase()];
    if (!component) return `<${tag}${attrs}${slash}>`;
    used.add(component);
    const cleanAttrs = attrs
      .replace(/\sxmlns(:xlink)?="[^"]*"/g, "")
      .replace(
        /\s([a-zA-Z_:][\w:.-]*)=/g,
        (_a, name: string) => ` ${toCamelAttribute(name)}=`,
      );
    return `<${component}${cleanAttrs}${slash}>`;
  });
  converted = converted.replace(
    new RegExp(`<(${VOID_TAGS})(\\s[^<>]*?)(?<!/)>`, "g"),
    "<$1$2 />",
  );

  const imports = [...used].sort();
  const name = pascalName(icon);
  return `import Svg, { ${imports.join(", ")} } from "react-native-svg";

export function ${name}({ size = ${c.size ?? icon.width} }: { size?: number }) {
  return (
    <Svg
      width={size}
      height={(size / ${icon.width}) * ${icon.height}}
      viewBox="0 0 ${icon.width} ${icon.height}"
    >
      ${converted}
    </Svg>
  );
}

export default ${name};
`;
}

export function formatVue(icon: IconLike, c: Customization): string {
  const body = customizedBody(icon, c);
  const width = c.size ?? icon.width;
  const height = c.size ?? icon.height;
  return `<script setup lang="ts">
withDefaults(defineProps<{ size?: number | string }>(), { size: ${width} });
</script>

<template>
  <svg
    xmlns="http://www.w3.org/2000/svg"
    :width="size"
    :height="size"
    viewBox="0 0 ${icon.width} ${icon.height}"
  >
    ${body}
  </svg>
</template>
`;
}
