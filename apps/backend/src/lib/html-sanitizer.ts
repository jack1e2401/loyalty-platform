const BLOCKED_CONTAINER_TAGS =
  /<\s*(script|style|iframe|object|embed|svg|math|form|noscript|template)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const HTML_COMMENT_REGEX = /<!--[\s\S]*?-->/g;
const TAG_REGEX = /<\/?([a-zA-Z0-9-]+)([^>]*)>/g;

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "h2",
  "h3",
  "h4",
  "ul",
  "ol",
  "li",
  "blockquote",
  "hr",
  "a",
  "img",
]);

const VOID_TAGS = new Set(["br", "hr", "img"]);

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function readAttr(attrs: string, name: string): string | null {
  const regex = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i");
  const match = attrs.match(regex);
  if (!match) return null;
  return (match[1] ?? match[2] ?? match[3] ?? "").trim();
}

export function isSafeImageUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value || value.length > 2048) return false;
  if (/[\s\u0000-\u001f\u007f]/.test(value)) return false;
  const lower = value.toLowerCase();
  if (lower.startsWith("data:") || lower.startsWith("javascript:") || lower.startsWith("vbscript:")) {
    return false;
  }
  if (value.startsWith("/uploads/") || value.startsWith("/images/")) {
    const prefix = value.startsWith("/uploads/") ? "/uploads/" : "/images/";
    return value.length > prefix.length && !value.includes("..") && !value.includes("\\");
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function isSafeLinkUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value || value.length > 2048) return false;
  if (/[\s\u0000-\u001f\u007f]/.test(value)) return false;
  const lower = value.toLowerCase();
  if (lower.startsWith("data:") || lower.startsWith("javascript:") || lower.startsWith("vbscript:")) {
    return false;
  }
  if (value.startsWith("/") && !value.startsWith("//") && !value.includes("\\")) {
    return true;
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Sanitizes rich HTML from TipTap/WYSIWYG editors using a strict tag and URL allowlist.
 * Blocks scripts, event handlers, and base64 data:image URIs.
 */
export function sanitizeRichHtml(input: string): string {
  const withoutBlocked = input
    .replace(HTML_COMMENT_REGEX, "")
    .replace(BLOCKED_CONTAINER_TAGS, "");

  return withoutBlocked.replace(TAG_REGEX, (full, rawTag: string, rawAttrs: string) => {
    const tag = rawTag.toLowerCase();
    const isClosing = full.startsWith("</");
    if (!ALLOWED_TAGS.has(tag)) return "";

    if (isClosing) {
      return VOID_TAGS.has(tag) ? "" : `</${tag}>`;
    }

    if (tag === "br" || tag === "hr") {
      return `<${tag}>`;
    }

    if (tag === "img") {
      const src = readAttr(rawAttrs, "src");
      if (!src || !isSafeImageUrl(src)) return "";
      const alt = readAttr(rawAttrs, "alt")?.slice(0, 200) ?? "";
      return alt ? `<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}">` : `<img src="${escapeAttr(src)}">`;
    }

    if (tag === "a") {
      const href = readAttr(rawAttrs, "href");
      if (!href || !isSafeLinkUrl(href)) return "<a>";
      const external = /^https?:\/\//i.test(href);
      return external
        ? `<a href="${escapeAttr(href)}" target="_blank" rel="noopener noreferrer">`
        : `<a href="${escapeAttr(href)}">`;
    }

    return `<${tag}>`;
  }).trim();
}

export function stripHtmlToText(html: string): string {
  return html
    .replace(BLOCKED_CONTAINER_TAGS, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

export function hasRichContent(sanitizedHtml: string): boolean {
  return stripHtmlToText(sanitizedHtml).length > 0 || /<img\b/i.test(sanitizedHtml);
}
