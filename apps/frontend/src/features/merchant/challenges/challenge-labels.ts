import type {
  ChallengeEffectiveStatus,
  ChallengeRewardGrantStatus,
  ChallengeRewardState,
  ChallengeType,
  MerchantChallengeDto,
} from "../../../api/challenges-types";

const typeLabels: Record<ChallengeType, string> = {
  ORDER_COUNT: "Số đơn hàng",
  DAILY_CHECKIN: "Điểm danh hằng ngày",
  SPEND_TOTAL: "Tổng chi tiêu",
};

const statusLabels: Record<ChallengeEffectiveStatus, string> = {
  DRAFT: "Bản nháp",
  ACTIVE: "Đang hoạt động",
  PAUSED: "Tạm dừng",
  ENDED: "Đã kết thúc",
  ARCHIVED: "Đã lưu trữ",
};

const rewardStateLabels: Record<ChallengeRewardState, string> = {
  IN_PROGRESS: "Đang thực hiện",
  WAITING_BUDGET: "Chờ ngân sách",
  LIMIT_REACHED: "Hết suất thưởng",
  REWARDED: "Đã nhận thưởng",
};

const grantStatusLabels: Record<ChallengeRewardGrantStatus, string> = {
  GRANTED: "Đã phát",
  REVERSED: "Đã thu hồi",
};

export const challengeTypeLabel = (type: ChallengeType) => typeLabels[type];
export const challengeStatusLabel = (status: ChallengeEffectiveStatus) => statusLabels[status];
export const challengeRewardStateLabel = (state: ChallengeRewardState) => rewardStateLabels[state];
export const challengeGrantStatusLabel = (status: ChallengeRewardGrantStatus) => grantStatusLabels[status];

export function challengeFinalRewardLabel(
  challenge: Pick<MerchantChallengeDto, "rewardMode" | "rewardPoints" | "rewardTurns" | "milestones">,
) {
  const hasMilestoneRewards = challenge.milestones.some(
    (milestone) => Number(milestone.rewardPoints ?? 0) > 0 || Number(milestone.rewardTurns ?? 0) > 0,
  );
  const finalMilestone = hasMilestoneRewards ? challenge.milestones.at(-1) : undefined;
  const points = finalMilestone?.rewardPoints !== undefined && finalMilestone.rewardPoints !== ""
    ? finalMilestone.rewardPoints
    : challenge.rewardMode === "GAME_TURNS" ? "0" : challenge.rewardPoints;
  const turns = finalMilestone?.rewardTurns ?? (challenge.rewardMode === "POINTS" ? 0 : challenge.rewardTurns);
  const rewards: string[] = [];
  if (Number(points) > 0) rewards.push(`${Number(points).toLocaleString("vi-VN", { maximumFractionDigits: 12 })} điểm`);
  if (turns > 0) rewards.push(`${turns.toLocaleString("vi-VN")} lượt chơi`);
  return rewards.length ? rewards.join(" + ") : "Không có thưởng";
}
