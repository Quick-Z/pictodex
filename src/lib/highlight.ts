const KEYWORDS = new Set([
  "import",
  "export",
  "from",
  "function",
  "return",
  "const",
  "let",
  "var",
  "type",
  "interface",
  "default",
  "extends",
  "new",
  "true",
  "false",
  "null",
  "undefined",
  "withDefaults",
  "defineProps",
  "component$",
  "Astro",
  "$props",
]);

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

const TOKEN =
  /(<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|\/\/[^\n]*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`|<\/?[A-Za-z][\w:-]*|\/?>|\{|\}|[A-Za-z_$][\w$-]*(?==)|\d+(?:\.\d+)?)/g;

/**
 * Tiny dependency-free highlighter (≈1 KB) used by the code preview and the
 * static code blocks. It never loads Shiki in the browser.
 */
export function highlight(code: string, language: string): string {
  if (language === "text" || language === "html") {
    if (language === "text") return escapeHtml(code);
  }
  let output = "";
  let cursor = 0;
  for (const match of code.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    output += escapeHtml(code.slice(cursor, index));
    const token = match[0];
    cursor = index + token.length;

    if (token.startsWith("<!--") || token.startsWith("//") || token.startsWith("/*")) {
      output += `<span class="text-tertiary">${escapeHtml(token)}</span>`;
    } else if (/^["'`]/.test(token)) {
      output += `<span class="text-syntax-string">${escapeHtml(token)}</span>`;
    } else if (/^<\/?[A-Za-z]/.test(token)) {
      output += `<span class="text-accent">${escapeHtml(token)}</span>`;
    } else if (token === ">" || token === "/>" || token === "{" || token === "}") {
      output += `<span class="text-accent">${escapeHtml(token)}</span>`;
    } else if (/^\d/.test(token)) {
      output += `<span class="text-syntax-number">${escapeHtml(token)}</span>`;
    } else if (/=$/.test(match[0]) || code[index + token.length] === "=") {
      output += `<span class="text-secondary">${escapeHtml(token)}</span>`;
    } else if (KEYWORDS.has(token)) {
      output += `<span class="text-accent">${escapeHtml(token)}</span>`;
    } else {
      output += escapeHtml(token);
    }
  }
  output += escapeHtml(code.slice(cursor));
  return output;
}
