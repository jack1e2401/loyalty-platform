import { sanitizeRichHtmlForDisplay } from "../../lib/rich-text";

interface RichTextContentProps {
  html: string;
  className?: string;
}

export function RichTextContent({ html, className = "" }: RichTextContentProps) {
  const safeHtml = sanitizeRichHtmlForDisplay(html);
  return (
    <div
      className={`rich-text-content text-sm leading-6 text-[#34493b] break-words ${className}`.trim()}
      dangerouslySetInnerHTML={{ __html: safeHtml }}
    />
  );
}
