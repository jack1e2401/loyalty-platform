import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  Dropdown,
  Input,
  Progress,
  Select,
  Space,
  Statistic,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import type { MenuProps } from "antd";
import type { ColumnsType } from "antd/es/table";
import {
  DotsThreeVertical,
  Eye,
  Pause,
  PencilSimple,
  Play,
  Plus,
  Question,
} from "@phosphor-icons/react";
import { createChallengesClient, translateChallengeError } from "../../../api/challenges-client";
import type {
  ChallengeEffectiveStatus,
  ChallengeType,
  ListMerchantChallengesParams,
  MerchantChallengeDto,
} from "../../../api/challenges-types";
import { useResource } from "../../../api/useResource";
import { ConfirmActionDialog } from "../../../components/ui/ConfirmActionDialog";
import { useToken } from "../merchant-page-support";
import {
  challengeFinalRewardLabel,
  challengeStatusLabel,
  challengeTypeLabel,
} from "./challenge-labels";
import { MerchantChallengesGuideDrawer } from "./MerchantChallengesGuideDrawer";

const api = createChallengesClient();
const STATUS_OPTIONS: ChallengeEffectiveStatus[] = ["DRAFT", "ACTIVE", "PAUSED", "ENDED", "ARCHIVED"];
const TYPE_OPTIONS: ChallengeType[] = ["ORDER_COUNT", "DAILY_CHECKIN", "SPEND_TOTAL"];

const STATUS_TAG_COLOR: Record<ChallengeEffectiveStatus, string> = {
  DRAFT: "default",
  ACTIVE: "success",
  PAUSED: "warning",
  ENDED: "error",
  ARCHIVED: "default",
};

type PendingDialog =
  | { kind: "status"; challenge: MerchantChallengeDto; operation: "activate" | "pause" }
  | { kind: "manage"; challenge: MerchantChallengeDto; operation: "archive" | "delete" };

const formatNumber = (value: string) =>
  Number(value).toLocaleString("vi-VN", { maximumFractionDigits: 4 });

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("vi-VN", { day: "numeric", month: "short", year: "numeric" });

function goalText(challenge: MerchantChallengeDto) {
  if (challenge.type === "ORDER_COUNT") return `${formatNumber(challenge.targetValue)} đơn hàng`;
  if (challenge.type === "DAILY_CHECKIN") return `${formatNumber(challenge.targetValue)} ngày điểm danh`;
  return `${formatNumber(challenge.targetValue)} ₫ chi tiêu`;
}

export function MerchantChallengesPage() {
  const token = useToken();
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get("q") ?? "";
  const rawStatus = searchParams.get("status");
  const status = STATUS_OPTIONS.includes(rawStatus as ChallengeEffectiveStatus)
    ? (rawStatus as ChallengeEffectiveStatus)
    : "";
  const rawType = searchParams.get("type");
  const type = TYPE_OPTIONS.includes(rawType as ChallengeType) ? (rawType as ChallengeType) : "";
  const rawPage = Number(searchParams.get("page"));
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  const [limit, setLimit] = useState(20);
  const [revision, setRevision] = useState(0);
  const [error, setError] = useState("");
  const [pending, setPending] = useState<PendingDialog | null>(null);
  const [confirmError, setConfirmError] = useState("");
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  function updateSearchParam(key: "q" | "status" | "type" | "page", value: string) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setSearchParams(next, { replace: true });
  }

  const filters = useMemo<ListMerchantChallengesParams>(
    () => ({ q, status, type, page, limit }),
    [q, status, type, page, limit],
  );
  const resource = useResource(
    () => api.listMerchantChallenges(filters, token),
    [filters, token, revision],
  );

  const items = resource.data?.items ?? [];
  const stats = useMemo(() => {
    const active = items.filter((item) => item.effectiveStatus === "ACTIVE").length;
    const completed = items.reduce((sum, item) => sum + item.completedCount, 0);
    return {
      total: resource.data?.pagination.totalItems ?? items.length,
      active,
      completed,
    };
  }, [items, resource.data]);

  async function toggleFeatured(challenge: MerchantChallengeDto) {
    setError("");
    try {
      await api.updateMerchantChallenge(challenge.id, { isFeatured: !challenge.isFeatured }, token);
      message.success(challenge.isFeatured ? "Đã bỏ nổi bật nhiệm vụ." : "Đã đặt nhiệm vụ làm nổi bật.");
      setRevision((current) => current + 1);
    } catch (reason) {
      setError(translateChallengeError(reason instanceof Error ? reason.message : "INVALID_INPUT"));
    }
  }

  async function confirmDialog() {
    if (!pending || confirmBusy) return;
    setConfirmBusy(true);
    setConfirmError("");
    try {
      if (pending.kind === "status") {
        if (pending.operation === "activate")
          await api.activateMerchantChallenge(pending.challenge.id, token);
        else await api.pauseMerchantChallenge(pending.challenge.id, token);
      } else if (pending.operation === "archive") {
        await api.archiveMerchantChallenge(pending.challenge.id, token);
      } else {
        await api.deleteMerchantChallenge(pending.challenge.id, token);
      }
      setPending(null);
      setRevision((current) => current + 1);
    } catch (reason) {
      setConfirmError(translateChallengeError(reason instanceof Error ? reason.message : "INVALID_INPUT"));
    } finally {
      setConfirmBusy(false);
    }
  }

  function buildMoreMenu(record: MerchantChallengeDto): MenuProps["items"] {
    const menuItems: NonNullable<MenuProps["items"]> = [
      {
        key: "feature",
        label: record.isFeatured ? "Bỏ nổi bật" : "Đặt làm nổi bật",
        onClick: () => void toggleFeatured(record),
      },
    ];
    if (record.status !== "ARCHIVED") {
      menuItems.push({
        key: "archive",
        label: "Lưu trữ",
        onClick: () => {
          setConfirmError("");
          setPending({ kind: "manage", challenge: record, operation: "archive" });
        },
      });
    }
    if (!record.hasProgress) {
      menuItems.push(
        { type: "divider" },
        {
          key: "delete",
          danger: true,
          label: "Xóa nhiệm vụ",
          onClick: () => {
            setConfirmError("");
            setPending({ kind: "manage", challenge: record, operation: "delete" });
          },
        },
      );
    }
    return menuItems;
  }

  const columns: ColumnsType<MerchantChallengeDto> = [
    {
      title: "Nhiệm vụ",
      key: "title",
      render: (_, record) => (
        <div>
          <div className="flex flex-wrap items-center gap-2 font-semibold text-stone-900">
            <Link to={`/merchant/challenges/${record.id}`} className="text-stone-900 hover:text-[#315e3d]">
              {record.title}
            </Link>
            {record.isFeatured ? <Tag color="gold">Nổi bật</Tag> : null}
          </div>
          <div className="mt-0.5 text-xs text-stone-500">
            {challengeTypeLabel(record.type)} · Mục tiêu: {goalText(record)}
          </div>
        </div>
      ),
    },
    {
      title: "Trạng thái",
      dataIndex: "effectiveStatus",
      key: "status",
      width: 140,
      render: (val: ChallengeEffectiveStatus) => (
        <Tag color={STATUS_TAG_COLOR[val] ?? "default"}>{challengeStatusLabel(val)}</Tag>
      ),
    },
    {
      title: "Phần thưởng cuối",
      key: "reward",
      width: 175,
      render: (_, record) => (
        <span className="text-sm font-medium text-stone-800">{challengeFinalRewardLabel(record)}</span>
      ),
    },
    {
      title: "Ngân sách",
      key: "budget",
      width: 170,
      render: (_, record) => {
        const total = Number(record.budgetTotal);
        const spent = Number(record.budgetSpent);
        const pct = total > 0 && Number.isFinite(spent / total) ? Math.min(100, Math.max(0, (spent / total) * 100)) : 0;
        return (
          <div className="space-y-1">
            <div className="text-xs tabular-nums text-stone-600">
              {formatNumber(record.budgetSpent)} / {formatNumber(record.budgetTotal)}
            </div>
            <Progress percent={Math.round(pct)} size="small" showInfo={false} strokeColor="#356b43" />
          </div>
        );
      },
    },
    {
      title: "Đã nhận",
      dataIndex: "completedCount",
      key: "completedCount",
      width: 95,
      render: (val: number) => <span className="font-semibold tabular-nums">{val.toLocaleString("vi-VN")}</span>,
    },
    {
      title: "Thời gian",
      key: "dates",
      width: 155,
      render: (_, record) => (
        <div className="text-xs text-stone-500">
          <div>Từ: {formatDate(record.startsAt)}</div>
          <div>Đến: {formatDate(record.endsAt)}</div>
        </div>
      ),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 265,
      render: (_, record) => {
        const canToggleStatus = record.effectiveStatus !== "ENDED" && record.effectiveStatus !== "ARCHIVED";
        const isActive = record.status === "ACTIVE";
        return (
          <Space size="small" wrap>
            <Link
              to={`/merchant/challenges/${record.id}`}
              aria-label={`Xem chi tiết nhiệm vụ ${record.title}`}
            >
              <Button size="small" icon={<Eye size={14} />}>
                Chi tiết
              </Button>
            </Link>
            <Link to={`/merchant/challenges/${record.id}/edit`}>
              <Button size="small" icon={<PencilSimple size={14} />}>
                Sửa
              </Button>
            </Link>
            {canToggleStatus ? (
              <Button
                size="small"
                type={isActive ? "default" : "primary"}
                icon={isActive ? <Pause size={14} /> : <Play size={14} />}
                aria-label={`${isActive ? "Tạm dừng" : "Kích hoạt"} nhiệm vụ ${record.title}`}
                onClick={() => {
                  setConfirmError("");
                  setPending({
                    kind: "status",
                    challenge: record,
                    operation: isActive ? "pause" : "activate",
                  });
                }}
              >
                {isActive ? "Tạm dừng" : "Kích hoạt"}
              </Button>
            ) : null}
            <Dropdown menu={{ items: buildMoreMenu(record) }} trigger={["click"]}>
              <Button
                size="small"
                icon={<DotsThreeVertical size={15} weight="bold" />}
                aria-label={`Thao tác nhiệm vụ ${record.title}`}
              />
            </Dropdown>
          </Space>
        );
      },
    },
  ];

  const dialogMeta = useMemo(() => {
    if (!pending) return null;
    if (pending.kind === "status") {
      const isPause = pending.operation === "pause";
      return {
        title: isPause ? "Tạm dừng nhiệm vụ?" : "Kích hoạt nhiệm vụ?",
        description: isPause
          ? "Nhiệm vụ sẽ tạm ngừng nhận tiến độ mới. Tiến độ và các lượt chờ ngân sách được giữ lại."
          : "Nhiệm vụ sẽ bắt đầu nhận các hoạt động đủ điều kiện. Các lượt đã chờ ngân sách cũng có thể được cấp thưởng.",
        confirmLabel: isPause ? "Tạm dừng" : "Kích hoạt",
        destructive: false,
      };
    }
    const isDelete = pending.operation === "delete";
    return {
      title: isDelete ? "Xóa nhiệm vụ?" : "Lưu trữ nhiệm vụ?",
      description: isDelete
        ? "Nhiệm vụ sẽ bị xóa vĩnh viễn khỏi cửa hàng. Thao tác này không thể hoàn tác."
        : "Nhiệm vụ sẽ ngừng nhận tiến độ mới. Tiến độ hiện tại và lịch sử thưởng vẫn được giữ lại.",
      confirmLabel: isDelete ? "Xóa nhiệm vụ" : "Lưu trữ",
      destructive: isDelete,
    };
  }, [pending]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Typography.Title level={3} style={{ margin: 0 }}>
            Nhiệm vụ &amp; Điểm danh
          </Typography.Title>
          <Typography.Text type="secondary">
            Quản lý chiến dịch đơn hàng, chi tiêu và điểm danh tặng điểm hoặc lượt chơi minigame.
          </Typography.Text>
        </div>
        <Space>
          <Button size="large" icon={<Question size={16} />} onClick={() => setGuideOpen(true)}>
            Hướng dẫn
          </Button>
          <Link to="/merchant/challenges/new">
            <Button type="primary" size="large" icon={<Plus size={16} />}>
              Tạo nhiệm vụ
            </Button>
          </Link>
        </Space>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card size="small">
          <Statistic title="Tổng chiến dịch" value={stats.total} />
        </Card>
        <Card size="small">
          <Statistic title="Đang hoạt động" value={stats.active} styles={{ content: { color: "#16a34a" } }} />
        </Card>
        <Card size="small">
          <Statistic title="Lượt đã nhận thưởng" value={stats.completed} />
        </Card>
      </div>

      <Card size="small">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Input.Search
            aria-label="Tìm nhiệm vụ"
            placeholder="Tìm theo tên nhiệm vụ..."
            allowClear
            style={{ width: 260 }}
            value={q}
            onChange={(event) => updateSearchParam("q", event.target.value)}
            onSearch={(val) => updateSearchParam("q", val)}
          />
          <Select
            aria-label="Lọc trạng thái"
            placeholder="Tất cả trạng thái"
            allowClear
            style={{ width: 170 }}
            value={status || undefined}
            onChange={(val) => updateSearchParam("status", val ?? "")}
            options={STATUS_OPTIONS.map((value) => ({ value, label: challengeStatusLabel(value) }))}
          />
          <Select
            aria-label="Lọc loại nhiệm vụ"
            placeholder="Tất cả loại"
            allowClear
            style={{ width: 190 }}
            value={type || undefined}
            onChange={(val) => updateSearchParam("type", val ?? "")}
            options={TYPE_OPTIONS.map((value) => ({ value, label: challengeTypeLabel(value) }))}
          />
        </div>

        {error || resource.error ? (
          <Alert
            type="error"
            message={error || translateChallengeError(resource.error ?? "")}
            className="mb-4"
          />
        ) : null}

        <Table<MerchantChallengeDto>
          rowKey="id"
          loading={resource.loading}
          columns={columns}
          dataSource={items}
          scroll={{ x: 960 }}
          pagination={{
            current: page,
            pageSize: limit,
            total: resource.data?.pagination.totalItems ?? 0,
            showSizeChanger: true,
            pageSizeOptions: [10, 20, 50],
            locale: { items_per_page: "/ trang" },
            onChange: (nextPage, nextLimit) => {
              setLimit(nextLimit);
              updateSearchParam("page", String(nextPage));
            },
          }}
        />
      </Card>

      {dialogMeta ? (
        <ConfirmActionDialog
          open
          onOpenChange={(open) => {
            if (!open && !confirmBusy) {
              setPending(null);
              setConfirmError("");
            }
          }}
          title={dialogMeta.title}
          description={dialogMeta.description}
          confirmLabel={dialogMeta.confirmLabel}
          destructive={dialogMeta.destructive}
          busy={confirmBusy}
          error={confirmError}
          onConfirm={() => void confirmDialog()}
        />
      ) : null}

      <MerchantChallengesGuideDrawer open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
