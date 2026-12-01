import { Card, Table, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import type {
  ChallengeParticipantDto,
  ChallengeRewardState,
  MerchantChallengeDto,
} from "../../../api/challenges-types";
import { challengeRewardStateLabel } from "./challenge-labels";
import { dateTime, participantProgress } from "./ChallengeDetailComponents";

type Props = {
  challenge: MerchantChallengeDto;
  participants: ChallengeParticipantDto[];
  totalItems: number;
  page: number;
  limit: number;
  onPageChange: (page: number, limit: number) => void;
};

const REWARD_STATE_COLOR: Record<ChallengeRewardState, string> = {
  IN_PROGRESS: "processing",
  WAITING_BUDGET: "warning",
  LIMIT_REACHED: "default",
  REWARDED: "success",
};

export function ChallengeParticipantsPanel({
  challenge,
  participants,
  totalItems,
  page,
  limit,
  onPageChange,
}: Props) {
  const columns: ColumnsType<ChallengeParticipantDto> = [
    {
      title: "Thành viên",
      dataIndex: "memberEmail",
      key: "memberEmail",
      render: (email: string) => <span className="font-medium text-stone-800">{email}</span>,
    },
    {
      title: "Tiến độ",
      key: "progress",
      width: 180,
      render: (_, participant) => (
        <span className="tabular-nums font-medium">{participantProgress(challenge, participant)}</span>
      ),
    },
    {
      title: "Trạng thái thưởng",
      dataIndex: "rewardState",
      key: "rewardState",
      width: 165,
      render: (state: ChallengeRewardState) => (
        <Tag color={REWARD_STATE_COLOR[state] ?? "default"}>{challengeRewardStateLabel(state)}</Tag>
      ),
    },
    {
      title: "Hoàn thành",
      dataIndex: "completedAt",
      key: "completedAt",
      width: 180,
      render: (completedAt: string | null) => (
        <span className="text-xs text-stone-500">
          {completedAt ? dateTime(completedAt) : "Đang tham gia"}
        </span>
      ),
    },
  ];

  return (
    <Card
      size="small"
      title={<span className="font-semibold">Thành viên tham gia</span>}
      extra={
        <Typography.Text type="secondary" className="text-xs">
          {totalItems.toLocaleString("vi-VN")} thành viên
        </Typography.Text>
      }
    >
      <Table<ChallengeParticipantDto>
        rowKey="progressId"
        size="small"
        columns={columns}
        dataSource={participants}
        locale={{ emptyText: "Chưa có thành viên nào tham gia nhiệm vụ này." }}
        pagination={{
          current: page,
          pageSize: limit,
          total: totalItems,
          showSizeChanger: true,
          pageSizeOptions: [10, 20, 50],
          locale: { items_per_page: "/ trang" },
          onChange: onPageChange,
        }}
      />
    </Card>
  );
}
