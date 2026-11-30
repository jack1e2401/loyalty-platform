import createDOMPurify from "dompurify";
import { resolveStorefrontAssetUrl } from "../api/storefront-client";

type PurifierLike = {
  sanitize: (dirty: string, cfg?: Record<string, unknown>) => string;
};

function getPurifier(): PurifierLike | null {
  const mod = createDOMPurify as unknown as
    | PurifierLike
    | { default?: PurifierLike | ((win: Window) => PurifierLike) }
    | ((win: Window) => PurifierLike);
  if (typeof (mod as PurifierLike)?.sanitize === "function") return mod as PurifierLike;
  const def = (mod as { default?: PurifierLike | ((win: Window) => PurifierLike) })?.default;
  if (typeof (def as PurifierLike)?.sanitize === "function") return def as PurifierLike;
  if (typeof def === "function" && typeof window !== "undefined") {
    const inst = def(window);
    if (typeof inst?.sanitize === "function") return inst;
  }
  if (typeof mod === "function" && typeof window !== "undefined") {
    const inst = mod(window);
    if (typeof inst?.sanitize === "function") return inst;
  }
  return null;
}

const ALLOWED_TAGS = [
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
];

const ALLOWED_ATTR = ["href", "target", "rel", "src", "alt"];
const ALLOWED_TAG_SET = new Set(ALLOWED_TAGS);
const VOID_TAG_SET = new Set(["br", "hr", "img"]);
const BLOCKED_CONTAINERS = /<\s*(script|style|iframe|object|embed|svg|math|form|noscript|template)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;

function fallbackSanitizeRichHtml(input: string): string {
  return input
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(BLOCKED_CONTAINERS, "")
    .replace(/<\/?([a-zA-Z0-9-]+)([^>]*)>/g, (full, rawTag: string, rawAttrs: string) => {
      const tag = rawTag.toLowerCase();
      if (!ALLOWED_TAG_SET.has(tag)) return "";
      if (full.startsWith("</")) return VOID_TAG_SET.has(tag) ? "" : `</${tag}>`;
      if (tag === "br" || tag === "hr") return `<${tag}>`;
      if (tag === "img") {
        const srcMatch = rawAttrs.match(/(?:^|\s)src\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i);
        const src = (srcMatch?.[1] ?? srcMatch?.[2] ?? srcMatch?.[3] ?? "").trim();
        if (!src || !isSafeEditorImageUrl(src)) return "";
        const resolved = resolveStorefrontAssetUrl(src) ?? src;
        return `<img src="${resolved.replace(/"/g, "&quot;")}">`;
      }
      if (tag === "a") {
        const hrefMatch = rawAttrs.match(/(?:^|\s)href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i);
        const href = (hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? "").trim();
        if (!href || /^\s*(javascript|data|vbscript):/i.test(href)) return "<a>";
        return `<a href="${href.replace(/"/g, "&quot;")}">`;
      }
      return `<${tag}>`;
    })
    .trim();
}

export function isSafeEditorImageUrl(raw: string): boolean {
  const value = raw.trim();
  if (!value || value.length > 2048 || /[\s\u0000-\u001f\u007f]/.test(value)) {
    return false;
  }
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

export function stripHtmlToText(html: string | null | undefined): string {
  if (!html) return "";
  return html
    .replace(/<\s*(script|style)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

export function hasRichEditorContent(html: string | null | undefined): boolean {
  if (!html) return false;
  return stripHtmlToText(html).length > 0 || /<img\b/i.test(html);
}

/**
 * Sanitizes rich HTML with DOMPurify for safe rendering and resolves /uploads/ image paths.
 * Plain-text legacy descriptions are escaped and wrapped in paragraphs automatically.
 */
export function sanitizeRichHtmlForDisplay(raw: string): string {
  const looksLikeHtml = /<\/?[a-zA-Z][^>]*>/.test(raw);
  const input = looksLikeHtml
    ? raw
    : raw
        .split(/\n{2,}/)
        .map((block) => `<p>${block.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`)
        .join("");

  const purifier = getPurifier();
  const sanitized = purifier
    ? purifier.sanitize(input, {
        ALLOWED_TAGS,
        ALLOWED_ATTR,
        ALLOW_DATA_ATTR: false,
      })
    : "";
  const clean = sanitized || fallbackSanitizeRichHtml(input);

  if (typeof document === "undefined") {
    return clean;
  }

  const container = document.createElement("div");
  container.innerHTML = clean;

  container.querySelectorAll("img").forEach((img) => {
    const src = img.getAttribute("src") ?? "";
    if (!isSafeEditorImageUrl(src)) {
      img.remove();
      return;
    }
    const resolved = resolveStorefrontAssetUrl(src);
    if (resolved) img.setAttribute("src", resolved);
    img.setAttribute("loading", "lazy");
  });

  container.querySelectorAll("a").forEach((anchor) => {
    const href = anchor.getAttribute("href") ?? "";
    if (/^\s*(javascript|data|vbscript):/i.test(href)) {
      anchor.removeAttribute("href");
      return;
    }
    if (/^https?:\/\//i.test(href)) {
      anchor.setAttribute("target", "_blank");
      anchor.setAttribute("rel", "noopener noreferrer");
    }
  });

  return container.innerHTML;
}
