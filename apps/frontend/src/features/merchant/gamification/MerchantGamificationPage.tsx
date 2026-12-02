import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  Drawer,
  Input,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { Plus, Play, Pause, StopCircle, PencilSimple, ClockCounterClockwise, Question } from "@phosphor-icons/react";
import { createGamificationClient, translateGamificationError } from "../../../api/gamification-client";
import type { GameCampaignDto, GameCampaignStatus, GamePlayLogDto, GameType } from "../../../api/gamification-types";
import { useResource } from "../../../api/useResource";
import { ConfirmActionDialog } from "../../../components/ui/ConfirmActionDialog";
import { useToken } from "../merchant-page-support";
import { MerchantGamificationGuideDrawer } from "./MerchantGamificationGuideDrawer";
import { GameCampaignDetailDrawer } from "./GameCampaignDetailDrawer";

const api = createGamificationClient();

const STATUS_META: Record<GameCampaignStatus, { label: string; color: string }> = {
  DRAFT: { label: "Bản nháp", color: "default" },
  TESTING: { label: "Đang thử", color: "processing" },
  ACTIVE: { label: "Đang chạy", color: "success" },
  PAUSED: { label: "Tạm dừng", color: "warning" },
  ENDED: { label: "Đã kết thúc", color: "error" },
};

const GAME_TYPE_LABEL: Record<GameType, string> = {
  LUCKY_WHEEL: "Vòng quay may mắn",
  SCRATCH_CARD: "Thẻ cào may mắn",
  GIFT_BOX: "Hộp quà bí ẩn",
};

const GAME_TYPE_THUMB: Record<GameType, string> = {
  LUCKY_WHEEL: "/images/gamification/lucky-wheel-badge.jpg",
  SCRATCH_CARD: "/images/gamification/golden-coin-star.jpg",
  GIFT_BOX: "/images/gamification/mystery-gift-box.jpg",
};

export function MerchantGamificationPage() {
  const token = useToken();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [gameTypeFilter, setGameTypeFilter] = useState<string>("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [pendingStatus, setPendingStatus] = useState<{ campaign: GameCampaignDto; nextStatus: GameCampaignStatus } | null>(null);
  const [busy, setBusy] = useState(false);
  const [logsTarget, setLogsTarget] = useState<GameCampaignDto | null>(null);
  const [detailTarget, setDetailTarget] = useState<GameCampaignDto | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const listRes = useResource(
    () => api.listMerchantCampaigns({ q, status: statusFilter, gameType: gameTypeFilter, page, limit: 15 }, token),
    [q, statusFilter, gameTypeFilter, page, token, revision],
  );

  const logsRes = useResource(
    () => (logsTarget ? api.listCampaignLogs(logsTarget.id, 1, 30, token) : Promise.resolve({ items: [], pagination: { page: 1, limit: 30, totalItems: 0, totalPages: 0 } })),
    [logsTarget, token],
  );

  const items = listRes.data?.items ?? [];
  const stats = useMemo(() => {
    const active = items.filter((c) => c.effectiveStatus === "ACTIVE").length;
    const totalPlays = items.reduce((sum, c) => sum + c.playCount, 0);
    return { total: listRes.data?.pagination.totalItems ?? items.length, active, totalPlays };
  }, [items, listRes.data]);

  async function confirmStatusChange() {
    if (!pendingStatus) return;
    setBusy(true);
    try {
      await api.setCampaignStatus(pendingStatus.campaign.id, pendingStatus.nextStatus, token);
      message.success("Đã cập nhật trạng thái chiến dịch.");
      setPendingStatus(null);
      setRevision((r) => r + 1);
    } catch (err) {
      message.error(translateGamificationError(err instanceof Error ? err.message : "INVALID_INPUT"));
    } finally {
      setBusy(false);
    }
  }

  const columns: ColumnsType<GameCampaignDto> = [
    {
      title: "Chiến dịch",
      key: "title",
      render: (_, record) => (
        <div className="flex items-center gap-3">
          <img
            src={GAME_TYPE_THUMB[record.gameType]}
            alt=""
            className="h-11 w-11 rounded-lg border border-stone-200 object-cover"
          />
          <div>
            <div className="flex items-center gap-2 font-semibold text-stone-900">
              <button
                type="button"
                onClick={() => setDetailTarget(record)}
                className="cursor-pointer text-left font-semibold text-[#24452f] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#335e3d]"
              >
                {record.title}
              </button>
              {record.isFeatured ? <Tag color="gold">Nổi bật</Tag> : null}
            </div>
            <div className="text-xs text-stone-500">{GAME_TYPE_LABEL[record.gameType]} · {record.prizeCount} ô giải thưởng</div>
          </div>
        </div>
      ),
    },
    {
      title: "Trạng thái",
      dataIndex: "effectiveStatus",
      key: "status",
      width: 130,
      render: (status: GameCampaignStatus) => {
        const meta = STATUS_META[status] ?? STATUS_META.DRAFT;
        return <Tag color={meta.color}>{meta.label}</Tag>;
      },
    },
    {
      title: "Lượt miễn phí",
      key: "turns",
      width: 150,
      render: (_, record) => (
        <div className="text-xs text-stone-600">
          <div>Khởi tạo: <strong>{record.initialFreeTurns}</strong></div>
          <div>Hằng ngày: <strong>{record.dailyFreeTurns}</strong></div>
        </div>
      ),
    },
    {
      title: "Lượt đã chơi",
      dataIndex: "playCount",
      key: "playCount",
      width: 115,
      render: (val: number) => <span className="font-semibold">{val.toLocaleString("vi-VN")}</span>,
    },
    {
      title: "Thời gian",
      key: "dates",
      width: 190,
      render: (_, record) => (
        <div className="text-xs text-stone-500">
          <div>Từ: {new Date(record.startsAt).toLocaleDateString("vi-VN")}</div>
          <div>Đến: {new Date(record.endsAt).toLocaleDateString("vi-VN")}</div>
        </div>
      ),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 240,
      render: (_, record) => (
        <Space size="small" wrap>
          <Link to={`/merchant/gamification/${record.id}/edit`}>
            <Button size="small" icon={<PencilSimple size={14} />}>Sửa</Button>
          </Link>
          <Button size="small" icon={<ClockCounterClockwise size={14} />} onClick={() => setLogsTarget(record)}>
            Lịch sử
          </Button>
          {record.status === "DRAFT" || record.status === "PAUSED" ? (
            <Button
              size="small"
              type="primary"
              icon={<Play size={14} />}
              onClick={() => setPendingStatus({ campaign: record, nextStatus: "ACTIVE" })}
            >
              Kích hoạt
            </Button>
          ) : null}
          {record.status === "ACTIVE" ? (
            <Button
              size="small"
              icon={<Pause size={14} />}
              onClick={() => setPendingStatus({ campaign: record, nextStatus: "PAUSED" })}
            >
              Tạm dừng
            </Button>
          ) : null}
          {record.status !== "ENDED" ? (
            <Button
              size="small"
              danger
              icon={<StopCircle size={14} />}
              onClick={() => setPendingStatus({ campaign: record, nextStatus: "ENDED" })}
            >
              Kết thúc
            </Button>
          ) : null}
        </Space>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Minigame & Vòng quay
          </Typography.Title>
          <Typography.Text type="secondary">
            Quản lý các chiến dịch vòng quay may mắn, thẻ cào và hộp quà bí ẩn gắn với phần thưởng thực.
          </Typography.Text>
        </div>
        <Space>
          <Button size="large" icon={<Question size={16} />} onClick={() => setGuideOpen(true)}>
            Hướng dẫn cấu hình
          </Button>
          <Link to="/merchant/gamification/new">
            <Button type="primary" size="large" icon={<Plus size={16} />}>
              Tạo minigame mới
            </Button>
          </Link>
        </Space>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card size="small"><Statistic title="Tổng chiến dịch" value={stats.total} /></Card>
        <Card size="small"><Statistic title="Đang hoạt động" value={stats.active} valueStyle={{ color: "#16a34a" }} /></Card>
        <Card size="small"><Statistic title="Tổng lượt đã chơi" value={stats.totalPlays} /></Card>
      </div>

      <Card size="small">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Input.Search
            placeholder="Tìm theo tên chiến dịch..."
            allowClear
            style={{ width: 260 }}
            onSearch={(val) => { setQ(val); setPage(1); }}
          />
          <Select
            placeholder="Trạng thái"
            allowClear
            style={{ width: 160 }}
            value={statusFilter || undefined}
            onChange={(val) => { setStatusFilter(val ?? ""); setPage(1); }}
            options={[
              { value: "DRAFT", label: "Bản nháp" },
              { value: "ACTIVE", label: "Đang chạy" },
              { value: "PAUSED", label: "Tạm dừng" },
              { value: "ENDED", label: "Đã kết thúc" },
            ]}
          />
          <Select
            placeholder="Loại minigame"
            allowClear
            style={{ width: 190 }}
            value={gameTypeFilter || undefined}
            onChange={(val) => { setGameTypeFilter(val ?? ""); setPage(1); }}
            options={[
              { value: "LUCKY_WHEEL", label: "Vòng quay may mắn" },
              { value: "SCRATCH_CARD", label: "Thẻ cào may mắn" },
              { value: "GIFT_BOX", label: "Hộp quà bí ẩn" },
            ]}
          />
        </div>

        {listRes.error ? <Alert type="error" message={translateGamificationError(listRes.error)} className="mb-4" /> : null}

        <Table
          rowKey="id"
          loading={listRes.loading}
          columns={columns}
          dataSource={items}
          pagination={{
            current: page,
            pageSize: 15,
            total: listRes.data?.pagination.totalItems ?? 0,
            onChange: setPage,
          }}
        />
      </Card>

      <ConfirmActionDialog
        open={Boolean(pendingStatus)}
        onOpenChange={(open) => { if (!open && !busy) setPendingStatus(null); }}
        title={
          pendingStatus?.nextStatus === "ACTIVE"
            ? "Kích hoạt minigame?"
            : pendingStatus?.nextStatus === "PAUSED"
              ? "Tạm dừng minigame?"
              : "Kết thúc minigame?"
        }
        description={
          pendingStatus?.nextStatus === "ACTIVE"
            ? `Sau khi kích hoạt "${pendingStatus.campaign.title}", khách hàng có thể thấy và tham gia chơi ngay trên cửa hàng.`
            : pendingStatus?.nextStatus === "PAUSED"
              ? `Khách hàng sẽ tạm thời không thể quay/mở quà trong "${pendingStatus.campaign.title}".`
              : `Kết thúc "${pendingStatus?.campaign.title}" là thao tác không thể hoàn tác.`
        }
        confirmLabel="Xác nhận"
        destructive={pendingStatus?.nextStatus === "ENDED"}
        busy={busy}
        onConfirm={confirmStatusChange}
      />

      <Drawer
        title={logsTarget ? `Lịch sử chơi: ${logsTarget.title}` : "Lịch sử chơi"}
        open={Boolean(logsTarget)}
        onClose={() => setLogsTarget(null)}
        width={680}
      >
        <Table<GamePlayLogDto>
          rowKey="id"
          size="small"
          loading={logsRes.loading}
          dataSource={logsRes.data?.items ?? []}
          pagination={false}
          columns={[
            {
              title: "Thành viên",
              key: "member",
              render: (_, log) => (
                <div>
                  <div className="font-medium">{log.memberName || "Khách hàng"}</div>
                  <div className="text-xs text-stone-500">{log.memberEmail}</div>
                </div>
              ),
            },
            {
              title: "Phần thưởng",
              key: "prize",
              render: (_, log) => (
                <Space size={4}>
                  <span>{log.prizeLabel}</span>
                  {log.wasPityTriggered ? <Tag color="purple">Pity</Tag> : null}
                </Space>
              ),
            },
            {
              title: "Thời gian",
              dataIndex: "createdAt",
              render: (v: string) => new Date(v).toLocaleString("vi-VN"),
            },
          ]}
        />
      </Drawer>
      <MerchantGamificationGuideDrawer open={guideOpen} onClose={() => setGuideOpen(false)} />

      <GameCampaignDetailDrawer
        campaign={detailTarget}
        token={token}
        onClose={() => setDetailTarget(null)}
        onOpenLogs={(campaign) => {
          setDetailTarget(null);
          setLogsTarget(campaign);
        }}
      />
    </div>
  );
}
