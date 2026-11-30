import { Button, Flex, Space, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import { ArrowSquareOut, CalendarBlank, MapPin, PencilSimple, Trash } from "@phosphor-icons/react";
import type { MerchantEventDto } from "../../api/events-types";
import { resolveStorefrontAssetUrl } from "../../api/storefront-client";
import { stripHtmlToText } from "../../lib/rich-text";
import { CmsDataTable, CmsStatusTag } from "../merchant/cms";
import { formatEventSchedule } from "./event-format";

interface MerchantEventsTableProps {
  items: MerchantEventDto[];
  storeSlug: string | null;
  busy: boolean;
  onEdit: (item: MerchantEventDto) => void;
  onTogglePublish: (item: MerchantEventDto) => void;
  onDelete: (item: MerchantEventDto) => void;
}

export function MerchantEventsTable({
  items,
  storeSlug,
  busy,
  onEdit,
  onTogglePublish,
  onDelete,
}: MerchantEventsTableProps) {
  const columns: ColumnsType<MerchantEventDto> = [
    {
      title: "Sự kiện",
      key: "event",
      render: (_, item) => {
        const bannerSrc = resolveStorefrontAssetUrl(item.bannerUrl);
        const snippet = stripHtmlToText(item.description);
        return (
          <Flex align="start" gap={12} className="min-w-0">
            {bannerSrc ? (
              <img
                src={bannerSrc}
                alt={item.title}
                className="h-14 w-20 shrink-0 rounded-lg border border-[#e3e9e2] object-cover"
              />
            ) : (
              <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg border border-dashed border-[#dce4db] bg-[#f6f9f6] text-[#8ba091]">
                <CalendarBlank size={20} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold text-[#1f3829]">{item.title}</div>
              <div className="mt-0.5 flex items-center gap-1 text-xs text-[#607567]">
                <MapPin size={13} className="shrink-0" />
                <span className="truncate">
                  {item.locationName}
                  {item.locationAddress ? ` · ${item.locationAddress}` : ""}
                </span>
              </div>
              {snippet && <p className="mt-1 line-clamp-1 text-xs text-[#738879]">{snippet}</p>}
            </div>
          </Flex>
        );
      },
    },
    {
      title: "Thời gian",
      key: "schedule",
      width: 220,
      render: (_, item) => (
        <span className="text-xs font-medium text-[#354c3d]">{formatEventSchedule(item.startAt, item.endAt)}</span>
      ),
    },
    {
      title: "Trạng thái",
      key: "status",
      width: 140,
      render: (_, item) => (
        <CmsStatusTag
          tone={item.status === "PUBLISHED" ? "success" : "neutral"}
          label={item.status === "PUBLISHED" ? "Đã xuất bản" : "Nháp"}
        />
      ),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 260,
      align: "right",
      render: (_, item) => {
        const publicUrl = storeSlug ? `/s/${storeSlug}/events/${item.slug}` : null;
        return (
          <Space size={6} wrap>
            <Button
              size="small"
              type={item.status === "DRAFT" ? "primary" : "default"}
              disabled={busy}
              onClick={() => onTogglePublish(item)}
            >
              {item.status === "DRAFT" ? "Xuất bản" : "Gỡ xuất bản"}
            </Button>
            <Tooltip title="Chỉnh sửa">
              <Button
                size="small"
                icon={<PencilSimple size={14} />}
                disabled={busy}
                aria-label="Chỉnh sửa"
                onClick={() => onEdit(item)}
              >
                Sửa
              </Button>
            </Tooltip>
            {item.status === "PUBLISHED" && publicUrl && (
              <Tooltip title="Xem trang công khai">
                <Button
                  size="small"
                  icon={<ArrowSquareOut size={14} />}
                  href={publicUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Xem trang công khai"
                />
              </Tooltip>
            )}
            {item.status === "DRAFT" && (
              <Tooltip title="Xóa bản nháp">
                <Button
                  size="small"
                  danger
                  icon={<Trash size={14} />}
                  disabled={busy}
                  aria-label="Xóa"
                  onClick={() => onDelete(item)}
                >
                  Xóa
                </Button>
              </Tooltip>
            )}
          </Space>
        );
      },
    },
  ];

  return <CmsDataTable<MerchantEventDto> label="Danh sách sự kiện" rowKey="id" columns={columns} rows={items} />;
}
