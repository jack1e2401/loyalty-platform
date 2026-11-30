import { useEffect, useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import {
  ArrowClockwise,
  ArrowCounterClockwise,
  ImageSquare,
  LinkSimple,
  ListBullets,
  ListNumbers,
  Quotes,
  TextB,
  TextHTwo,
  TextHThree,
  TextItalic,
  TextStrikethrough,
  UploadSimple,
} from "@phosphor-icons/react";
import { isSafeEditorImageUrl, stripHtmlToText } from "../../lib/rich-text";

interface RichTextEditorProps {
  id?: string;
  ariaLabel?: string;
  value: string;
  onChange: (html: string) => void;
  onUploadImage?: (file: File) => Promise<string>;
  placeholder?: string;
  maxPlainLength?: number;
  maxHtmlLength?: number;
  disabled?: boolean;
  minHeight?: number;
}

function normalizeInitialHtml(raw: string): string {
  if (!raw) return "";
  if (/<\/?[a-zA-Z][^>]*>/.test(raw)) return raw;
  return raw
    .split(/\n{2,}/)
    .map((block) => `<p>${block.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function ToolbarButton({
  active,
  disabled,
  label,
  onClick,
  children,
}: {
  active?: boolean;
  disabled?: boolean;
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex h-8 w-8 items-center justify-center rounded-md border text-xs transition-colors ${
        active
          ? "border-[#356b43] bg-[#edf5ef] text-[#224f2f]"
          : "border-transparent text-[#3f5747] hover:bg-[#f2f6f2]"
      } disabled:cursor-not-allowed disabled:opacity-40`}
    >
      {children}
    </button>
  );
}

export function RichTextEditor({
  id,
  ariaLabel,
  value,
  onChange,
  onUploadImage,
  placeholder = "Nhập nội dung chi tiết...",
  maxPlainLength = 5000,
  maxHtmlLength = 20000,
  disabled = false,
  minHeight = 200,
}: RichTextEditorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [panel, setPanel] = useState<"image" | "link" | null>(null);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [linkUrlInput, setLinkUrlInput] = useState("");
  const [uploading, setUploading] = useState(false);
  const [mediaError, setMediaError] = useState("");

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        link: false,
      }),
      Image.configure({
        allowBase64: false,
        inline: false,
      }),
      Link.configure({
        openOnClick: false,
        autolink: true,
      }),
      Placeholder.configure({
        placeholder,
      }),
    ],
    content: normalizeInitialHtml(value),
    editable: !disabled,
    onUpdate: ({ editor: current }) => {
      onChange(current.getHTML());
    },
    editorProps: {
      attributes: {
        ...(id ? { id } : {}),
        ...(ariaLabel ? { "aria-label": ariaLabel } : {}),
        role: "textbox",
        "aria-multiline": "true",
        class: "tiptap-editor-surface focus:outline-none px-3.5 py-3 text-sm leading-6 text-[#1f3829]",
        style: `min-height: ${minHeight}px`,
      },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
        if (files.length === 0) return false;
        event.preventDefault();
        if (!onUploadImage) {
          setMediaError("Vui lòng chèn ảnh bằng URL hợp lệ (không hỗ trợ dán base64).");
          return true;
        }
        void handleImageFileUpload(files[0]);
        return true;
      },
      handleDrop: (_view, event) => {
        const files = Array.from(event.dataTransfer?.files ?? []).filter((f) => f.type.startsWith("image/"));
        if (files.length === 0) return false;
        event.preventDefault();
        if (!onUploadImage) {
          setMediaError("Vui lòng chèn ảnh bằng URL hợp lệ (không hỗ trợ kéo ảnh base64).");
          return true;
        }
        void handleImageFileUpload(files[0]);
        return true;
      },
    },
  });

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(!disabled);
  }, [editor, disabled]);

  useEffect(() => {
    if (!editor) return;
    const normalized = normalizeInitialHtml(value);
    if (editor.getHTML() !== normalized) {
      editor.commands.setContent(normalized, { emitUpdate: false });
    }
  }, [editor, value]);

  async function handleImageFileUpload(file: File) {
    if (!onUploadImage || !editor || uploading) return;
    setUploading(true);
    setMediaError("");
    try {
      const url = await onUploadImage(file);
      if (!isSafeEditorImageUrl(url)) {
        setMediaError("URL ảnh trả về không hợp lệ.");
        return;
      }
      editor.chain().focus().setImage({ src: url }).run();
      setPanel(null);
      setImageUrlInput("");
    } catch (reason) {
      setMediaError(reason instanceof Error ? reason.message : "Không thể tải ảnh lên.");
    } finally {
      setUploading(false);
    }
  }

  function insertImageByUrl() {
    if (!editor) return;
    const trimmed = imageUrlInput.trim();
    if (!isSafeEditorImageUrl(trimmed)) {
      setMediaError("Chỉ chấp nhận URL https://, /uploads/... hoặc /images/... (chặn ảnh base64).");
      return;
    }
    setMediaError("");
    editor.chain().focus().setImage({ src: trimmed }).run();
    setImageUrlInput("");
    setPanel(null);
  }

  function applyLink() {
    if (!editor) return;
    const trimmed = linkUrlInput.trim();
    if (!trimmed) {
      editor.chain().focus().unsetLink().run();
      setPanel(null);
      return;
    }
    if (!/^https?:\/\//i.test(trimmed) && !trimmed.startsWith("/")) {
      setMediaError("Liên kết phải bắt đầu bằng https://, http:// hoặc /");
      return;
    }
    setMediaError("");
    editor.chain().focus().setLink({ href: trimmed }).run();
    setLinkUrlInput("");
    setPanel(null);
  }

  const plainLength = stripHtmlToText(value).length;
  const htmlLength = value.length;
  const plainExceeded = plainLength > maxPlainLength;
  const htmlExceeded = htmlLength > maxHtmlLength;

  return (
    <div className={`overflow-hidden rounded-xl border bg-white ${plainExceeded || htmlExceeded ? "border-[#c2410c]" : "border-[#dbe3d9]"}`}>
      <div className="flex flex-wrap items-center gap-0.5 border-b border-[#e5ece3] bg-[#f7faf7] px-2 py-1.5">
        <ToolbarButton label="In đậm" active={editor?.isActive("bold")} disabled={disabled} onClick={() => editor?.chain().focus().toggleBold().run()}>
          <TextB size={16} weight="bold" />
        </ToolbarButton>
        <ToolbarButton label="In nghiêng" active={editor?.isActive("italic")} disabled={disabled} onClick={() => editor?.chain().focus().toggleItalic().run()}>
          <TextItalic size={16} />
        </ToolbarButton>
        <ToolbarButton label="Gạch ngang" active={editor?.isActive("strike")} disabled={disabled} onClick={() => editor?.chain().focus().toggleStrike().run()}>
          <TextStrikethrough size={16} />
        </ToolbarButton>
        <span className="mx-1 h-4 w-px bg-[#dce4db]" aria-hidden="true" />
        <ToolbarButton label="Tiêu đề H2" active={editor?.isActive("heading", { level: 2 })} disabled={disabled} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}>
          <TextHTwo size={16} />
        </ToolbarButton>
        <ToolbarButton label="Tiêu đề H3" active={editor?.isActive("heading", { level: 3 })} disabled={disabled} onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}>
          <TextHThree size={16} />
        </ToolbarButton>
        <span className="mx-1 h-4 w-px bg-[#dce4db]" aria-hidden="true" />
        <ToolbarButton label="Danh sách chấm" active={editor?.isActive("bulletList")} disabled={disabled} onClick={() => editor?.chain().focus().toggleBulletList().run()}>
          <ListBullets size={16} />
        </ToolbarButton>
        <ToolbarButton label="Danh sách số" active={editor?.isActive("orderedList")} disabled={disabled} onClick={() => editor?.chain().focus().toggleOrderedList().run()}>
          <ListNumbers size={16} />
        </ToolbarButton>
        <ToolbarButton label="Trích dẫn" active={editor?.isActive("blockquote")} disabled={disabled} onClick={() => editor?.chain().focus().toggleBlockquote().run()}>
          <Quotes size={16} />
        </ToolbarButton>
        <span className="mx-1 h-4 w-px bg-[#dce4db]" aria-hidden="true" />
        <ToolbarButton
          label="Chèn liên kết"
          active={panel === "link" || editor?.isActive("link")}
          disabled={disabled}
          onClick={() => {
            setMediaError("");
            setLinkUrlInput((editor?.getAttributes("link").href as string | undefined) ?? "");
            setPanel((cur) => (cur === "link" ? null : "link"));
          }}
        >
          <LinkSimple size={16} />
        </ToolbarButton>
        <ToolbarButton
          label="Chèn ảnh"
          active={panel === "image"}
          disabled={disabled}
          onClick={() => {
            setMediaError("");
            setPanel((cur) => (cur === "image" ? null : "image"));
          }}
        >
          <ImageSquare size={16} />
        </ToolbarButton>
        <span className="mx-1 h-4 w-px bg-[#dce4db]" aria-hidden="true" />
        <ToolbarButton label="Hoàn tác" disabled={disabled || !editor?.can().undo()} onClick={() => editor?.chain().focus().undo().run()}>
          <ArrowCounterClockwise size={16} />
        </ToolbarButton>
        <ToolbarButton label="Làm lại" disabled={disabled || !editor?.can().redo()} onClick={() => editor?.chain().focus().redo().run()}>
          <ArrowClockwise size={16} />
        </ToolbarButton>
      </div>

      {panel === "image" && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#e5ece3] bg-[#fcfdfc] px-3 py-2 text-xs">
          {onUploadImage && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void handleImageFileUpload(file);
                }}
              />
              <button
                type="button"
                disabled={uploading || disabled}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#356b43] bg-[#356b43] px-2.5 font-medium text-white hover:bg-[#2a5636] disabled:opacity-50"
              >
                <UploadSimple size={14} />
                {uploading ? "Đang tải..." : "Tải ảnh lên"}
              </button>
            </>
          )}
          <input
            type="url"
            value={imageUrlInput}
            onChange={(e) => setImageUrlInput(e.target.value)}
            placeholder="Hoặc dán URL ảnh (https://... hoặc /uploads/...)"
            className="h-8 min-w-[200px] flex-1 rounded-lg border border-[#dbe3d9] px-2.5 text-xs focus:border-[#356b43] focus:outline-none"
          />
          <button
            type="button"
            disabled={uploading}
            onClick={insertImageByUrl}
            className="h-8 rounded-lg border border-[#dbe3d9] bg-white px-2.5 font-medium text-[#20392a] hover:bg-[#f2f6f2]"
          >
            Chèn ảnh
          </button>
        </div>
      )}

      {panel === "link" && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#e5ece3] bg-[#fcfdfc] px-3 py-2 text-xs">
          <input
            type="url"
            value={linkUrlInput}
            onChange={(e) => setLinkUrlInput(e.target.value)}
            placeholder="https://... hoặc /s/..."
            className="h-8 min-w-[200px] flex-1 rounded-lg border border-[#dbe3d9] px-2.5 text-xs focus:border-[#356b43] focus:outline-none"
          />
          <button
            type="button"
            onClick={applyLink}
            className="h-8 rounded-lg border border-[#356b43] bg-[#356b43] px-2.5 font-medium text-white hover:bg-[#2a5636]"
          >
            Áp dụng
          </button>
        </div>
      )}

      {mediaError && (
        <div className="border-b border-[#fed7aa] bg-[#fff7ed] px-3 py-1.5 text-xs text-[#c2410c]">
          {mediaError}
        </div>
      )}

      <EditorContent editor={editor} />

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e5ece3] bg-[#fafcfa] px-3 py-1.5 text-[11px] text-[#687d6e]">
        <span>Hỗ trợ định dạng văn bản & ảnh URL (/uploads, https://)</span>
        <span className={plainExceeded || htmlExceeded ? "font-semibold text-[#c2410c]" : ""}>
          {plainLength.toLocaleString("vi-VN")} / {maxPlainLength.toLocaleString("vi-VN")} ký tự chữ
          {htmlExceeded ? " (vượt dung lượng HTML tối đa)" : ""}
        </span>
      </div>
    </div>
  );
}
