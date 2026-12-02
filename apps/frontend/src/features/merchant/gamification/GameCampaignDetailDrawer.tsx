import { Button, Descriptions, Drawer, Space, Table, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { Link } from "react-router-dom";
import { PencilSimple, ClockCounterClockwise } from "@phosphor-icons/react";
import { createGamificationClient } from "../../../api/gamification-client";
import type { GameCampaignDto, GamePrizeDto } from "../../../api/gamification-types";
import { useResource } from "../../../api/useResource";
import { RichTextContent } from "../../../components/ui/RichTextContent";

const api = createGamificationClient();

const PRIZE_TYPE_LABEL: Record<string, string> = {
  NO_PRIZE: "Chúc may mắn",
  POINTS: "Điểm thưởng",
  VOUCHER: "Voucher giảm giá",
  REWARD: "Quà tặng hiện vật",
  EXTRA_TURN: "Thêm lượt chơi",
};

interface GameCampaignDetailDrawerProps {
  campaign: GameCampaignDto | null;
  token: string;
  onClose(): void;
  onOpenLogs(campaign: GameCampaignDto): void;
}

export function GameCampaignDetailDrawer({
  campaign,
  token,
  onClose,
  onOpenLogs,
}: GameCampaignDetailDrawerProps) {
  const detailRes = useResource<GameCampaignDto | null>(
    () => (campaign && token ? api.getMerchantCampaign(campaign.id, token).then((r) => r.campaign) : Promise.resolve(null)),
    [campaign?.id, token],
  );

  const detail = detailRes.data;

  const prizeColumns: ColumnsType<GamePrizeDto> = [
    { title: "Tên ô thưởng", dataIndex: "label", key: "label" },
    {
      title: "Loại",
      dataIndex: "prizeType",
      key: "prizeType",
      render: (val: string) => <Tag>{PRIZE_TYPE_LABEL[val] ?? val}</Tag>,
    },
    {
      title: "Trọng số",
      dataIndex: "weight",
      key: "weight",
      align: "right",
      render: (val: number) => <span className="tabular-nums">{val}</span>,
    },
    {
      title: "Đã trao / Giới hạn",
      key: "awarded",
      align: "right",
      render: (_, row) => (
        <span className="tabular-nums">
          {row.awardedCount} / {row.maxAwards ?? "∞"}
        </span>
      ),
    },
  ];

  return (
    <Drawer
      open={Boolean(campaign)}
      title={campaign?.title ?? "Chi tiết minigame"}
      width={680}
      onClose={onClose}
      extra={
        campaign && (
          <Space>
            <Button icon={<ClockCounterClockwise size={14} />} onClick={() => onOpenLogs(campaign)}>
              Lịch sử
            </Button>
            <Link to={`/merchant/gamification/${campaign.id}/edit`}>
              <Button type="primary" icon={<PencilSimple size={14} />}>
                Chỉnh sửa
              </Button>
            </Link>
          </Space>
        )
      }
    >
      {detailRes.loading && !detail ? (
        <div className="py-8 text-center text-sm text-gray-500">Đang tải chi tiết chiến dịch...</div>
      ) : detail ? (
        <div className="space-y-5">
          <Descriptions bordered size="small" column={2}>
            <Descriptions.Item label="Loại game">{detail.gameType}</Descriptions.Item>
            <Descriptions.Item label="Trạng thái">{detail.effectiveStatus}</Descriptions.Item>
            <Descriptions.Item label="Lượt khởi tạo">{detail.initialFreeTurns}</Descriptions.Item>
            <Descriptions.Item label="Lượt miễn phí / ngày">{detail.dailyFreeTurns}</Descriptions.Item>
            <Descriptions.Item label="Giới hạn chơi / ngày">{detail.maxPlaysPerDay ?? "Không giới hạn"}</Descriptions.Item>
            <Descriptions.Item label="Điểm đổi 1 lượt">{detail.turnPointCost ?? "Không bật"}</Descriptions.Item>
            <Descriptions.Item label="Thời gian bắt đầu">
              {new Date(detail.startsAt).toLocaleString("vi-VN")}
            </Descriptions.Item>
            <Descriptions.Item label="Thời gian kết thúc">
              {new Date(detail.endsAt).toLocaleString("vi-VN")}
            </Descriptions.Item>
            {detail.description && (
              <Descriptions.Item label="Mô tả" span={2}>
                {detail.description}
              </Descriptions.Item>
            )}
          </Descriptions>

          <div>
            <div className="mb-2 text-sm font-semibold text-stone-900">
              Danh sách ô giải thưởng ({detail.prizes?.length ?? 0})
            </div>
            <Table
              rowKey="id"
              size="small"
              columns={prizeColumns}
              dataSource={detail.prizes ?? []}
              pagination={false}
            />
          </div>

          {detail.rulesHtml && (
            <div>
              <div className="mb-2 text-sm font-semibold text-stone-900">Thể lệ chương trình</div>
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-4">
                <RichTextContent html={detail.rulesHtml} />
              </div>
            </div>
          )}
        </div>
      ) : null}
    </Drawer>
  );
}
