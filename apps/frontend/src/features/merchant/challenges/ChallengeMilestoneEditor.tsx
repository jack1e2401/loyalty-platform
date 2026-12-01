import { LockKey, Plus, Trash } from "@phosphor-icons/react";
import { Alert, Button, Card, Input, Tag, Typography } from "antd";
import type { ChallengeMilestoneInput, ChallengeType } from "../../../api/challenges-types";

function nextAvailableThreshold(milestones: ChallengeMilestoneInput[], targetValue: string): string | null {
  if (!/^\d+$/.test(targetValue) || BigInt(targetValue) <= 0n) return null;
  const target = BigInt(targetValue);
  let previous = 0n;
  for (const milestone of milestones) {
    let threshold: bigint;
    try {
      threshold = BigInt(milestone.thresholdValue);
    } catch {
      return null;
    }
    if (threshold - previous > 1n) return (previous + 1n).toString();
    previous = threshold;
  }
  return target - previous > 1n ? (previous + 1n).toString() : null;
}

function formatThreshold(type: ChallengeType, threshold: string) {
  let formatted = threshold;
  try {
    formatted = BigInt(threshold).toLocaleString("vi-VN");
  } catch {
    /* Keep the current input while it is being edited. */
  }
  if (type === "ORDER_COUNT") return `${formatted} đơn hàng`;
  if (type === "DAILY_CHECKIN") return `${formatted} ngày điểm danh`;
  return `${formatted} ₫ chi tiêu`;
}

export function ChallengeMilestoneEditor({
  milestones,
  targetValue,
  type,
  locked,
  onChange,
}: {
  milestones: ChallengeMilestoneInput[];
  targetValue: string;
  type: ChallengeType;
  locked: boolean;
  onChange: (milestones: ChallengeMilestoneInput[]) => void;
}) {
  const finalIndex = milestones.length - 1;
  const addThreshold = nextAvailableThreshold(milestones, targetValue);
  const canAdd = !locked && milestones.length < 10 && addThreshold !== null;

  function update(index: number, patch: Partial<ChallengeMilestoneInput>) {
    onChange(
      milestones.map((milestone, currentIndex) =>
        currentIndex === index ? { ...milestone, ...patch } : milestone,
      ),
    );
  }

  function addMilestone() {
    if (!canAdd || !addThreshold) return;
    const newMilestone = {
      thresholdValue: addThreshold,
      title: `Mốc ${milestones.length + 1}`,
      description: "",
    };
    const index = milestones.findIndex((milestone) => BigInt(milestone.thresholdValue) > BigInt(addThreshold));
    const insertionIndex = index === -1 ? milestones.length : index;
    const next = [...milestones];
    next.splice(insertionIndex, 0, newMilestone);
    onChange(next);
  }

  function removeMilestone(index: number) {
    if (locked || index === finalIndex || milestones.length <= 1) return;
    onChange(milestones.filter((_, currentIndex) => currentIndex !== index));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Typography.Text strong className="block text-stone-800">
            Thiết lập hành trình thành viên
          </Typography.Text>
          <Typography.Text type="secondary" className="text-xs">
            Có thể đặt thưởng điểm hoặc lượt ở từng mốc. Mốc cuối dùng mức thưởng ở Bước 2 cho trường nào để trống.
          </Typography.Text>
        </div>
        <Button icon={<Plus size={15} weight="bold" />} disabled={!canAdd} onClick={addMilestone}>
          Thêm mốc
        </Button>
      </div>

      {locked ? (
        <Alert
          type="warning"
          showIcon
          icon={<LockKey size={16} />}
          title="Ngưỡng và cấu trúc mốc đã khóa vì nhiệm vụ được kích hoạt hoặc đã có tiến độ. Bạn vẫn có thể chỉnh nội dung và mức thưởng."
        />
      ) : null}

      <div className="flex flex-col gap-3">
        {milestones.map((milestone, index) => {
          const isFinal = index === finalIndex;
          return (
            <Card
              key={`${index}-${milestone.thresholdValue}`}
              size="small"
              title={
                <div className="flex items-center gap-2.5">
                  <Tag color={isFinal ? "green" : "default"} style={{ margin: 0 }}>
                    Mốc {index + 1}
                  </Tag>
                  <span className="truncate font-semibold text-stone-800">
                    {milestone.title || `Mốc ${index + 1}`}
                  </span>
                  <span className="text-xs font-normal text-stone-500">
                    · {formatThreshold(type, milestone.thresholdValue)}
                  </span>
                </div>
              }
              extra={
                isFinal ? (
                  <Tag icon={<LockKey size={12} />} color="success" style={{ margin: 0 }}>
                    Mốc cuối
                  </Tag>
                ) : !locked ? (
                  <Button
                    size="small"
                    danger
                    type="text"
                    icon={<Trash size={15} />}
                    aria-label={`Xóa mốc ${milestone.title || index + 1}`}
                    onClick={() => removeMilestone(index)}
                  />
                ) : null
              }
            >
              <div className="flex flex-col gap-3">
                <div className="grid gap-3 sm:grid-cols-[minmax(8rem,.7fr)_minmax(12rem,1.2fr)]">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-stone-600">
                      Ngưỡng mốc {index + 1}
                    </span>
                    <Input
                      aria-label={`Ngưỡng mốc ${index + 1}`}
                      disabled={locked || isFinal}
                      type="number"
                      min="1"
                      step="1"
                      value={milestone.thresholdValue}
                      onChange={(event) => update(index, { thresholdValue: event.target.value })}
                    />
                    {isFinal ? (
                      <span className="mt-1 block text-[11px] text-stone-400">
                        Tự khớp với mục tiêu chiến dịch.
                      </span>
                    ) : null}
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-stone-600">
                      Tiêu đề mốc {index + 1}
                    </span>
                    <Input
                      aria-label={`Tiêu đề mốc ${index + 1}`}
                      maxLength={80}
                      value={milestone.title}
                      placeholder="Ví dụ: Ghé quán lần đầu"
                      onChange={(event) => update(index, { title: event.target.value })}
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-stone-600">
                    Mô tả mốc {index + 1}
                  </span>
                  <Input.TextArea
                    aria-label={`Mô tả mốc ${index + 1}`}
                    maxLength={240}
                    rows={2}
                    value={milestone.description}
                    placeholder="Nội dung ngắn hiển thị dưới mốc tiến độ."
                    onChange={(event) => update(index, { description: event.target.value })}
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-stone-600">
                      Điểm thưởng tại mốc {index + 1}
                    </span>
                    <Input
                      aria-label={`Điểm thưởng tại mốc ${index + 1}`}
                      type="number"
                      min="0"
                      step="any"
                      value={milestone.rewardPoints ?? ""}
                      placeholder={isFinal ? "Dùng mức thưởng ở Bước 2" : "Không thưởng điểm"}
                      onChange={(event) => update(index, { rewardPoints: event.target.value || undefined })}
                    />
                    <span className="mt-1 block text-[11px] text-stone-400">
                      {isFinal ? "Để trống để dùng mức điểm thưởng ở Bước 2." : "Để trống nếu mốc này không thưởng điểm."}
                    </span>
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-stone-600">
                      Lượt chơi thưởng tại mốc {index + 1}
                    </span>
                    <Input
                      aria-label={`Lượt chơi thưởng tại mốc ${index + 1}`}
                      type="number"
                      min="0"
                      max="1000"
                      step="1"
                      value={milestone.rewardTurns ?? ""}
                      placeholder={isFinal ? "Dùng mức thưởng ở Bước 2" : "Không thưởng lượt"}
                      onChange={(event) =>
                        update(index, {
                          rewardTurns: event.target.value === "" ? undefined : Number(event.target.value),
                        })
                      }
                    />
                    <span className="mt-1 block text-[11px] text-stone-400">
                      {isFinal ? "Để trống để dùng mức lượt chơi ở Bước 2." : "Để trống nếu mốc này không thưởng lượt."}
                    </span>
                  </label>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <Card
        size="small"
        title={<span className="text-sm font-semibold">Xem trước trên client</span>}
        extra={<span className="text-xs text-stone-500">{milestones.length}/10 mốc</span>}
        className="bg-stone-50"
      >
        <ol className="grid gap-2.5 sm:grid-cols-2">
          {milestones.map((milestone, index) => (
            <li
              key={`${index}-${milestone.thresholdValue}`}
              className="flex min-w-0 items-start gap-2.5 rounded-lg border border-stone-200 bg-white p-3"
            >
              <Tag
                color={index === milestones.length - 1 ? "green" : "default"}
                style={{ margin: 0, flexShrink: 0 }}
              >
                {index + 1}
              </Tag>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-stone-800">
                  {milestone.title || `Mốc ${index + 1}`}
                </p>
                <p className="mt-0.5 text-xs font-medium text-[#315e3d]">
                  {formatThreshold(type, milestone.thresholdValue)}
                </p>
                {milestone.description ? (
                  <p className="mt-1 line-clamp-2 text-xs text-stone-500">{milestone.description}</p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </Card>
    </div>
  );
}
