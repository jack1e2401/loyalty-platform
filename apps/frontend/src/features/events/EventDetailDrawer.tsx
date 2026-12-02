import { Button, Descriptions, Drawer, Space } from "antd";
import { ArrowSquareOut, PencilSimple } from "@phosphor-icons/react";
import type { MerchantEventDto } from "../../api/events-types";
import { resolveStorefrontAssetUrl } from "../../api/storefront-client";
import { RichTextContent } from "../../components/ui/RichTextContent";
import { CmsStatusTag } from "../merchant/cms";
import { formatEventSchedule } from "./event-format";

interface EventDetailDrawerProps {
  event: MerchantEventDto | null;
  storeSlug: string | null;
  onClose(): void;
  onEdit(event: MerchantEventDto): void;
}

export function EventDetailDrawer({
  event,
  storeSlug,
  onClose,
  onEdit,
}: EventDetailDrawerProps) {
  const bannerSrc = event ? resolveStorefrontAssetUrl(event.bannerUrl) : null;
  const publicUrl = event && storeSlug ? `/s/${storeSlug}/events/${event.slug}` : null;

  return (
    <Drawer
      open={Boolean(event)}
      title={event?.title ?? "Chi tiết sự kiện"}
      width={620}
      onClose={onClose}
      extra={
        event && (
          <Space>
            {event.status === "PUBLISHED" && publicUrl && (
              <Button icon={<ArrowSquareOut size={15} />} href={publicUrl} target="_blank" rel="noopener noreferrer">
                Xem công khai
              </Button>
            )}
            <Button
              type="primary"
              icon={<PencilSimple size={15} />}
              onClick={() => {
                onClose();
                onEdit(event);
              }}
            >
              Chỉnh sửa
            </Button>
          </Space>
        )
      }
    >
      {event && (
        <div className="space-y-5">
          {bannerSrc && (
            <img
              src={bannerSrc}
              alt={event.title}
              className="max-h-56 w-full rounded-xl border border-[#e3e9e2] object-cover"
            />
          )}

          <Descriptions bordered size="small" column={1}>
            <Descriptions.Item label="Trạng thái">
              <CmsStatusTag
                tone={event.status === "PUBLISHED" ? "success" : "neutral"}
                label={event.status === "PUBLISHED" ? "Đã xuất bản" : "Nháp"}
              />
            </Descriptions.Item>
            <Descriptions.Item label="Thời gian">{formatEventSchedule(event.startAt, event.endAt)}</Descriptions.Item>
            <Descriptions.Item label="Địa điểm">
              {event.locationName}
              {event.locationAddress ? ` · ${event.locationAddress}` : ""}
            </Descriptions.Item>
            <Descriptions.Item label="Đường dẫn (slug)">{event.slug}</Descriptions.Item>
          </Descriptions>

          <div>
            <div className="mb-2 text-sm font-semibold text-[#1f3829]">Nội dung sự kiện</div>
            <div className="rounded-xl border border-[#e3e9e2] bg-[#f8faf7] p-4">
              <RichTextContent html={event.description} />
            </div>
          </div>
        </div>
      )}
    </Drawer>
  );
}
