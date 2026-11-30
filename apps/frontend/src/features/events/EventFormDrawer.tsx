import { useEffect, useState } from "react";
import { Alert, Button, Flex, Form, Input } from "antd";
import { createStorefrontClient } from "../../api/storefront-client";
import type { CreateEventInput, MerchantEventDto, UpdateEventInput } from "../../api/events-types";
import { RichTextEditor } from "../../components/ui/RichTextEditor";
import { hasRichEditorContent, stripHtmlToText } from "../../lib/rich-text";
import { CmsFormDrawer } from "../merchant/cms";
import { StorefrontImageField } from "../storefront/StorefrontImageField";
import {
  EVENT_SLUG_PATTERN,
  fromDateTimeLocalValue,
  isValidEventBannerUrl,
  toDateTimeLocalValue,
} from "./event-format";

const storefrontApi = createStorefrontClient(import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000");

interface EventFormState {
  title: string;
  slug: string;
  description: string;
  bannerUrl: string;
  startAt: string;
  endAt: string;
  locationName: string;
  locationAddress: string;
}

const emptyForm: EventFormState = {
  title: "",
  slug: "",
  description: "",
  bannerUrl: "",
  startAt: "",
  endAt: "",
  locationName: "",
  locationAddress: "",
};

function toFormState(event: MerchantEventDto | "new"): EventFormState {
  if (event === "new") return emptyForm;
  return {
    title: event.title,
    slug: event.slug,
    description: event.description,
    bannerUrl: event.bannerUrl ?? "",
    startAt: toDateTimeLocalValue(event.startAt),
    endAt: toDateTimeLocalValue(event.endAt),
    locationName: event.locationName,
    locationAddress: event.locationAddress ?? "",
  };
}

interface EventFormDrawerProps {
  target: MerchantEventDto | "new" | null;
  token: string;
  busy: boolean;
  error: string;
  onClose(): void;
  onSubmit(payload: CreateEventInput | UpdateEventInput): Promise<void>;
}

export function EventFormDrawer({ target, token, busy, error, onClose, onSubmit }: EventFormDrawerProps) {
  const [form, setForm] = useState<EventFormState>(emptyForm);
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    if (target) {
      setForm(toFormState(target));
      setValidationError("");
    }
  }, [target]);

  const uploadMedia = (file: File) => storefrontApi.uploadMedia(file, token).then((r) => r.url);

  async function handleSubmit() {
    if (busy || !target) return;

    const title = form.title.trim();
    const slug = form.slug.trim();
    const bannerUrl = form.bannerUrl.trim();
    const locationName = form.locationName.trim();
    const locationAddress = form.locationAddress.trim();

    if (!title) {
      setValidationError("Vui lòng nhập tiêu đề sự kiện.");
      return;
    }
    if (slug && !EVENT_SLUG_PATTERN.test(slug)) {
      setValidationError("Slug chỉ gồm chữ thường, số và dấu gạch nối (ví dụ: workshop-ca-phe).");
      return;
    }
    if (target !== "new" && !slug) {
      setValidationError("Slug sự kiện không được để trống khi cập nhật.");
      return;
    }

    const startIso = fromDateTimeLocalValue(form.startAt);
    const endIso = fromDateTimeLocalValue(form.endAt);
    if (!startIso || !endIso) {
      setValidationError("Vui lòng chọn thời gian bắt đầu và kết thúc hợp lệ.");
      return;
    }
    if (new Date(endIso).getTime() <= new Date(startIso).getTime()) {
      setValidationError("Thời gian kết thúc phải sau thời gian bắt đầu.");
      return;
    }

    if (!locationName) {
      setValidationError("Vui lòng nhập tên địa điểm.");
      return;
    }
    if (!hasRichEditorContent(form.description)) {
      setValidationError("Vui lòng nhập mô tả sự kiện.");
      return;
    }
    if (stripHtmlToText(form.description).length > 5000 || form.description.length > 20000) {
      setValidationError("Mô tả sự kiện vượt quá giới hạn ký tự cho phép.");
      return;
    }
    if (bannerUrl && !isValidEventBannerUrl(bannerUrl)) {
      setValidationError("Ảnh bìa phải bắt đầu bằng https://, http://, /images/ hoặc /uploads/.");
      return;
    }

    setValidationError("");
    const payload: CreateEventInput | UpdateEventInput = {
      title,
      ...(slug ? { slug } : {}),
      description: form.description,
      bannerUrl: bannerUrl || null,
      startAt: startIso,
      endAt: endIso,
      locationName,
      locationAddress: locationAddress || null,
    };

    await onSubmit(payload);
  }

  const displayError = validationError || error;

  return (
    <CmsFormDrawer
      open={target !== null}
      width={760}
      title={target === "new" ? "Tạo sự kiện mới" : target ? `Chỉnh sửa sự kiện #${target.id}` : ""}
      onClose={() => {
        if (!busy) onClose();
      }}
      footer={
        <Flex justify="end" gap={10}>
          <Button onClick={onClose} disabled={busy}>
            Hủy
          </Button>
          <Button type="primary" loading={busy} onClick={() => void handleSubmit()}>
            {target === "new" ? "Tạo bản nháp" : "Lưu thay đổi"}
          </Button>
        </Flex>
      }
    >
      <Form layout="vertical" requiredMark={false} className="space-y-4">
        <div className="rounded-xl border border-[#e3e9e2] bg-[#fafcfa] p-4">
          <p className="mb-3 text-xs font-bold uppercase tracking-wide text-[#496352]">1. Thông tin & Lịch trình</p>
          <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            <Form.Item label="Tiêu đề sự kiện *">
              <Input
                aria-label="Tiêu đề sự kiện"
                maxLength={191}
                placeholder="Ví dụ: Workshop pha chế cuối tuần"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </Form.Item>
            <Form.Item label="Đường dẫn (slug)" extra="Để trống để tự tạo từ tiêu đề">
              <Input
                aria-label="Đường dẫn (slug)"
                maxLength={191}
                placeholder="workshop-pha-che-cuoi-tuan"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
              />
            </Form.Item>
            <Form.Item label="Thời gian bắt đầu *">
              <Input
                type="datetime-local"
                aria-label="Thời gian bắt đầu"
                value={form.startAt}
                onChange={(e) => setForm({ ...form, startAt: e.target.value })}
              />
            </Form.Item>
            <Form.Item label="Thời gian kết thúc *">
              <Input
                type="datetime-local"
                aria-label="Thời gian kết thúc"
                value={form.endAt}
                onChange={(e) => setForm({ ...form, endAt: e.target.value })}
              />
            </Form.Item>
            <Form.Item label="Tên địa điểm *">
              <Input
                aria-label="Tên địa điểm"
                maxLength={191}
                placeholder="Cửa hàng Quận 1"
                value={form.locationName}
                onChange={(e) => setForm({ ...form, locationName: e.target.value })}
              />
            </Form.Item>
            <Form.Item label="Địa chỉ chi tiết (tùy chọn)">
              <Input
                aria-label="Địa chỉ chi tiết"
                maxLength={500}
                placeholder="123 Lê Lợi, Quận 1, TP.HCM"
                value={form.locationAddress}
                onChange={(e) => setForm({ ...form, locationAddress: e.target.value })}
              />
            </Form.Item>
          </div>
        </div>

        <div className="rounded-xl border border-[#e3e9e2] bg-white p-4">
          <p className="mb-3 text-xs font-bold uppercase tracking-wide text-[#496352]">2. Ảnh bìa & Nội dung chi tiết</p>
          <div className="space-y-4">
            <StorefrontImageField
              label="Ảnh bìa sự kiện (tùy chọn)"
              value={form.bannerUrl || null}
              onChange={(url) => setForm({ ...form, bannerUrl: url ?? "" })}
              onUpload={uploadMedia}
            />

            <Form.Item label="Mô tả sự kiện *" className="mb-0">
              <RichTextEditor
                id="merchant-event-description"
                ariaLabel="Mô tả sự kiện"
                value={form.description}
                onChange={(html) => setForm({ ...form, description: html })}
                onUploadImage={uploadMedia}
                placeholder="Chia sẻ lịch trình, nội dung nổi bật, hình ảnh không gian và lưu ý cho khách ghé thăm..."
                minHeight={220}
              />
            </Form.Item>
          </div>
        </div>

        {displayError && <Alert type="error" showIcon title={displayError} />}
      </Form>
    </CmsFormDrawer>
  );
}
