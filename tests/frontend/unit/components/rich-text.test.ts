import { describe, expect, it } from "vitest";
import { hasRichEditorContent, isSafeEditorImageUrl, sanitizeRichHtmlForDisplay, stripHtmlToText } from "../../../../apps/frontend/src/lib/rich-text";

describe("rich-text utilities", () => {
  it("blocks base64 data:image and javascript: URLs", () => {
    expect(isSafeEditorImageUrl("data:image/png;base64,iVBORw0KGgo=")).toBe(false);
    expect(isSafeEditorImageUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeEditorImageUrl("/uploads/merchant-1/banner.png")).toBe(true);
    expect(isSafeEditorImageUrl("https://cdn.example.com/banner.webp")).toBe(true);
  });

  it("strips empty editor paragraphs and extracts plain text", () => {
    expect(hasRichEditorContent("<p></p>")).toBe(false);
    expect(hasRichEditorContent("<p><br></p>")).toBe(false);
    expect(hasRichEditorContent('<img src="/uploads/merchant-1/a.jpg">')).toBe(true);
    expect(stripHtmlToText("<h2>Tiêu đề</h2><p>Nội dung <strong>chi tiết</strong></p>")).toBe(
      "Tiêu đề Nội dung chi tiết",
    );
  });

  it("sanitizes XSS payloads and resolves /uploads/ image URLs for display", () => {
    const clean = sanitizeRichHtmlForDisplay(
      '<p>Cà phê <strong>Arabica</strong></p><img src="/uploads/merchant-1/a.jpg" onerror="alert(1)"><script>alert(2)</script>',
    );
    expect(clean).toContain("<p>Cà phê <strong>Arabica</strong></p>");
    expect(clean).toContain("http://localhost:3000/uploads/merchant-1/a.jpg");
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("onerror");
  });
});
