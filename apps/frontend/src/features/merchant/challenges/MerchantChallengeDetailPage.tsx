import { useState } from "react";
import { ArrowLeft, PencilSimple } from "@phosphor-icons/react";
import {
  Alert,
  Button,
  Card,
  Descriptions,
  Progress,
  Space,
  Spin,
  Statistic,
  Table,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { Link, useParams } from "react-router-dom";
import { createChallengesClient, translateChallengeError } from "../../../api/challenges-client";
import type { ChallengeEffectiveStatus, MerchantChallengeDto } from "../../../api/challenges-types";
import { useResource } from "../../../api/useResource";
import { useToken } from "../merchant-page-support";
import {
  challengeFinalRewardLabel,
  challengeGrantStatusLabel,
  challengeStatusLabel,
  challengeTypeLabel,
} from "./challenge-labels";
import { dateTime, formatPts } from "./ChallengeDetailComponents";
import { ChallengeParticipantsPanel } from "./ChallengeParticipantsPanel";
import { MerchantChallengeStatusAction } from "./MerchantChallengeStatusAction";

const api = createChallengesClient();

const STATUS_TAG_COLOR: Record<ChallengeEffectiveStatus, string> = {
  DRAFT: "default",
  ACTIVE: "success",
  PAUSED: "warning",
  ENDED: "error",
  ARCHIVED: "default",
};

const shortDate = (value: string) =>
  new Date(value).toLocaleDateString("vi-VN", { day: "numeric", month: "short", year: "numeric" });

function goalText(challenge: MerchantChallengeDto) {
  const target = formatPts(challenge.targetValue);
  if (challenge.type === "ORDER_COUNT") return `${target} đơn hàng`;
  if (challenge.type === "DAILY_CHECKIN") return `${target} ngày điểm danh`;
  return `${target} ₫ chi tiêu`;
}

export function MerchantChallengeDetailPage() {
  const { challengeId = "" } = useParams();
  const id = Number(challengeId);
  const token = useToken();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const resource = useResource(
    () => api.getMerchantChallenge(id, token, page, limit),
    [id, token, page, limit],
  );

  if (!Number.isSafeInteger(id) || id <= 0) {
    return (
      <Alert
        type="error"
        showIcon
        message="Mã nhiệm vụ không hợp lệ."
        action={
          <Link to="/merchant/challenges">
            <Button size="small">Quay lại danh sách</Button>
          </Link>
        }
      />
    );
  }
  if (resource.loading) {
    return (
      <div className="flex min-h-60 items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }
  if (resource.error || !resource.data) {
    return (
      <Alert
        type="error"
        showIcon
        message={resource.error ? translateChallengeError(resource.error) : "Không tìm thấy nhiệm vụ."}
        action={
          <Button size="small" onClick={resource.reload}>
            Thử lại
          </Button>
        }
      />
    );
  }

  const { challenge, participants, recentGrants } = resource.data;
  const totalBudget = Number(challenge.budgetTotal);
  const usedBudget = Number(challenge.budgetSpent);
  const usedPercent =
    totalBudget > 0 && Number.isFinite(usedBudget / totalBudget)
      ? Math.min(100, Math.max(0, (usedBudget / totalBudget) * 100))
      : 0;

  type GrantItem = (typeof recentGrants)[number];
  const grantColumns: ColumnsType<GrantItem> = [
    {
      title: "Thành viên",
      dataIndex: "memberEmail",
      key: "memberEmail",
      render: (email: string) => <span className="font-medium text-stone-800">{email}</span>,
    },
    {
      title: "Lần / Thời gian",
      key: "grantedAt",
      render: (_, grant) => (
        <div className="text-xs text-stone-500">
          Lần {grant.cycle} · {dateTime(grant.grantedAt)}
          {grant.reversedAt ? ` · Thu hồi ${dateTime(grant.reversedAt)}` : ""}
        </div>
      ),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      key: "status",
      width: 140,
      render: (status: GrantItem["status"]) => (
        <Tag color={status === "GRANTED" ? "success" : "default"}>{challengeGrantStatusLabel(status)}</Tag>
      ),
    },
    {
      title: "Điểm thưởng",
      key: "points",
      width: 140,
      align: "right",
      render: (_, grant) => (
        <span
          className={`font-semibold tabular-nums ${
            grant.status === "REVERSED" ? "text-stone-500" : "text-[#315e3d]"
          }`}
        >
          {grant.status === "REVERSED" ? "−" : "+"}
          {formatPts(grant.pointsGranted)} điểm
        </span>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-5 pb-8">
      <div>
        <Link
          to="/merchant/challenges"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-[#315e3d]"
        >
          <ArrowLeft size={15} /> Danh sách nhiệm vụ
        </Link>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Typography.Title level={3} style={{ margin: 0 }}>
              {challenge.title}
            </Typography.Title>
            <Tag color={STATUS_TAG_COLOR[challenge.effectiveStatus] ?? "default"}>
              {challengeStatusLabel(challenge.effectiveStatus)}
            </Tag>
            <Tag>{challengeTypeLabel(challenge.type)}</Tag>
            {challenge.isFeatured ? <Tag color="gold">Nổi bật trên cửa hàng</Tag> : null}
          </div>
          <Typography.Text type="secondary">
            {challenge.description || "Theo dõi hiệu quả, thành viên và ngân sách của chiến dịch."}
          </Typography.Text>
        </div>

        <Space wrap>
          <MerchantChallengeStatusAction challenge={challenge} token={token} onSuccess={resource.reload} />
          <Link to={`/merchant/challenges/${id}/edit`} aria-label="Chỉnh sửa nhiệm vụ">
            <Button icon={<PencilSimple size={15} />}>Chỉnh sửa nhiệm vụ</Button>
          </Link>
        </Space>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card size="small">
          <Statistic title="Đang tham gia" value={challenge.inProgressCount} />
        </Card>
        <Card size="small">
          <Statistic
            title="Đã nhận thưởng"
            value={challenge.completedCount}
            styles={{ content: { color: "#16a34a" } }}
          />
        </Card>
        <Card size="small">
          <Statistic
            title="Chờ ngân sách"
            value={challenge.waitingBudgetCount}
            styles={{ content: { color: challenge.waitingBudgetCount > 0 ? "#d97706" : undefined } }}
          />
        </Card>
        <Card size="small">
          <Statistic
            title="Điểm thưởng ròng đã cấp"
            value={`${formatPts(challenge.budgetSpent)} điểm`}
          />
        </Card>
      </div>

      <Card size="small" title={<span className="font-semibold">Cấu hình chiến dịch</span>}>
        <Descriptions size="small" column={{ xs: 1, sm: 2, lg: 3 }} bordered>
          <Descriptions.Item label="Mục tiêu">{goalText(challenge)}</Descriptions.Item>
          <Descriptions.Item label="Thời gian">
            {shortDate(challenge.startsAt)} – {shortDate(challenge.endsAt)}
          </Descriptions.Item>
          <Descriptions.Item label="Phần thưởng cuối">
            {challengeFinalRewardLabel(challenge)}
          </Descriptions.Item>
          <Descriptions.Item label="Ngân sách còn lại">
            {formatPts(challenge.budgetRemaining)} / {formatPts(challenge.budgetTotal)} điểm
          </Descriptions.Item>
          <Descriptions.Item label="Suất thưởng">
            {challenge.maxRewardRecipients == null
              ? "Không giới hạn"
              : `${(challenge.rewardSlotsRemaining ?? 0).toLocaleString("vi-VN")} còn lại (tối đa ${challenge.maxRewardRecipients.toLocaleString("vi-VN")} hội viên)`}
          </Descriptions.Item>
          <Descriptions.Item label="Ngân sách đã sử dụng">
            <div className="space-y-1">
              <div className="text-xs tabular-nums text-stone-600">
                {formatPts(challenge.budgetSpent)} / {formatPts(challenge.budgetTotal)} điểm
              </div>
              <Progress percent={Math.round(usedPercent)} size="small" strokeColor="#356b43" />
            </div>
          </Descriptions.Item>
        </Descriptions>
      </Card>

      <ChallengeParticipantsPanel
        challenge={challenge}
        participants={participants.items}
        totalItems={participants.pagination.totalItems}
        page={participants.pagination.page}
        limit={participants.pagination.limit}
        onPageChange={(nextPage, nextLimit) => {
          setPage(nextPage);
          setLimit(nextLimit);
        }}
      />

      <Card
        size="small"
        title={<span className="font-semibold">Lịch sử điểm thưởng</span>}
        extra={
          <Typography.Text type="secondary" className="text-xs">
            Gồm điểm đã phát và các khoản được thu hồi
          </Typography.Text>
        }
      >
        <Table<GrantItem>
          rowKey="id"
          size="small"
          columns={grantColumns}
          dataSource={recentGrants}
          pagination={false}
          locale={{ emptyText: "Chưa có giao dịch điểm thưởng." }}
        />
      </Card>
    </div>
  );
}
