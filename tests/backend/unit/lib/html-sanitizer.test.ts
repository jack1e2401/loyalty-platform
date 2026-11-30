import assert from "node:assert/strict";
import test from "node:test";
import { hasRichContent, isSafeImageUrl, sanitizeRichHtml, stripHtmlToText } from "../../../../apps/backend/src/lib/html-sanitizer.js";

test("sanitizeRichHtml preserves safe formatting and strips XSS payloads", () => {
  const dirty = [
    "<h2>Nguồn gốc</h2>",
    "<p>Hạt <strong>Arabica</strong> <em>Cầu Đất</em></p>",
    '<p><a href="https://hikari.example.com" onclick="alert(1)">Xem thêm</a></p>',
    '<img src="/uploads/merchant-1/coffee.png" onerror="alert(2)" alt="Cà phê">',
    "<script>alert(3)</script>",
    '<iframe src="https://evil.example"></iframe>',
  ].join("");

  const clean = sanitizeRichHtml(dirty);
  assert.match(clean, /<h2>Nguồn gốc<\/h2>/);
  assert.match(clean, /<strong>Arabica<\/strong>/);
  assert.match(clean, /rel="noopener noreferrer"/);
  assert.match(clean, /<img src="\/uploads\/merchant-1\/coffee\.png" alt="Cà phê">/);
  assert.doesNotMatch(clean, /<script|onclick|onerror|<iframe/i);
});

test("sanitizeRichHtml strips base64 data:image and javascript: URLs", () => {
  const clean = sanitizeRichHtml(
    '<p>Ảnh</p><img src="data:image/png;base64,iVBORw0KGgo="><a href="javascript:alert(1)">Link</a>',
  );
  assert.equal(clean, "<p>Ảnh</p><a>Link</a>");
  assert.equal(isSafeImageUrl("data:image/png;base64,abc"), false);
  assert.equal(isSafeImageUrl("https://cdn.example.com/a.jpg"), true);
  assert.equal(isSafeImageUrl("/uploads/merchant-1/a.jpg"), true);
});

test("stripHtmlToText and hasRichContent handle empty editor output and plain text", () => {
  assert.equal(hasRichContent("<p></p>"), false);
  assert.equal(hasRichContent("<p><br></p>"), false);
  assert.equal(hasRichContent('<img src="/uploads/merchant-1/a.png">'), true);
  assert.equal(stripHtmlToText("<p>Hello <strong>World</strong></p>"), "Hello World");
  assert.equal(sanitizeRichHtml("Rang vừa < 200 độ."), "Rang vừa < 200 độ.");
});
