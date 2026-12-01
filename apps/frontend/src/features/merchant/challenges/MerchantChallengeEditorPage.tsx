import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check } from "@phosphor-icons/react";
import { Alert, Button, Card, Checkbox, Descriptions, Input, Spin, Tag, Typography } from "antd";
import { Link, useNavigate, useParams } from "react-router-dom";
import { createChallengesClient, translateChallengeError } from "../../../api/challenges-client";
import { createGamificationClient } from "../../../api/gamification-client";
import type { ChallengeMilestoneInput, ChallengeRewardMode, ChallengeType, CreateChallengeInput, MerchantChallengeDto, UpdateChallengeInput } from "../../../api/challenges-types";
import { useResource } from "../../../api/useResource";
import { ConfirmActionDialog } from "../../../components/ui/ConfirmActionDialog";
import { useToken } from "../merchant-page-support";
import { challengeTypeLabel } from "./challenge-labels";
import { ChallengeEditorStep } from "./ChallengeEditorStep";
import { ChallengeMilestoneEditor } from "./ChallengeMilestoneEditor";
import { buildDefaultChallengeMilestones, reconcileChallengeMilestonesForTarget, validateChallengeMilestones } from "../../challenges/challenge-milestone-defaults";

const api = createChallengesClient();
const gameApi = createGamificationClient();
type Form = { title: string; description: string; type: ChallengeType; targetValue: string; rewardMode: ChallengeRewardMode; rewardPoints: string; rewardTurns: string; gameCampaignId: string; requireConsecutive: boolean; budgetTotal: string; startsAt: string; endsAt: string; isFeatured: boolean; limited: boolean; recipientLimit: string };
const empty: Form = { title: "", description: "", type: "ORDER_COUNT", targetValue: "1", rewardMode: "POINTS", rewardPoints: "1", rewardTurns: "1", gameCampaignId: "", requireConsecutive: false, budgetTotal: "1", startsAt: "", endsAt: "", isFeatured: false, limited: false, recipientLimit: "100" };

function localInput(value: string) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function trimDecimal(value: string) {
  return value.includes(".") ? value.replace(/\.?0+$/, "") : value;
}

function decimalAtLeast(left: string, right: string) {
  const precision = Math.max(left.split(".")[1]?.length ?? 0, right.split(".")[1]?.length ?? 0);
  const scale = 10n ** BigInt(precision);
  const exact = (value: string) => {
    const [whole = "0", fraction = ""] = value.split(".");
    return BigInt(whole) * scale + BigInt((fraction + "0".repeat(precision)).slice(0, precision) || "0");
  };
  try { return exact(left) >= exact(right); } catch { return false; }
}

function toForm(challenge: MerchantChallengeDto): Form {
  return {
    title: challenge.title,
    description: challenge.description,
    type: challenge.type,
    targetValue: challenge.targetValue,
    rewardMode: challenge.rewardMode ?? "POINTS",
    rewardPoints: trimDecimal(challenge.rewardPoints),
    rewardTurns: String(challenge.rewardTurns ?? 0),
    gameCampaignId: challenge.gameCampaignId ? String(challenge.gameCampaignId) : "",
    requireConsecutive: Boolean(challenge.requireConsecutive),
    budgetTotal: trimDecimal(challenge.budgetTotal),
    startsAt: localInput(challenge.startsAt),
    endsAt: localInput(challenge.endsAt),
    isFeatured: challenge.isFeatured,
    limited: challenge.maxRewardRecipients != null,
    recipientLimit: challenge.maxRewardRecipients?.toString() ?? "100",
  };
}

function validate(step: number, form: Form, existing?: MerchantChallengeDto, milestones: ChallengeMilestoneInput[] = []): string {
  if (step === 0 && !form.title.trim()) return "Vui lòng nhập tên nhiệm vụ.";
  if (step === 1) {
    if (!Number.isFinite(Number(form.targetValue)) || Number(form.targetValue) <= 0 ||
        (form.rewardMode !== "GAME_TURNS" && (!Number.isFinite(Number(form.rewardPoints)) || Number(form.rewardPoints) <= 0))) {
      return "Mục tiêu và điểm thưởng phải lớn hơn 0.";
    }
    if (form.rewardMode !== "POINTS" && (!Number.isInteger(Number(form.rewardTurns)) || Number(form.rewardTurns) < 1)) {
      return "Số lượt chơi thưởng phải là số nguyên dương.";
    }
  }
  if (step === 2) {
    const startsAt = new Date(form.startsAt);
    const endsAt = new Date(form.endsAt);
    if (!form.startsAt || !form.endsAt || Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) {
      return "Ngày kết thúc phải lớn hơn ngày bắt đầu.";
    }
    if (!Number.isFinite(Number(form.budgetTotal)) || Number(form.budgetTotal) < 0) return "Ngân sách phải là số không âm.";
    if (existing && !decimalAtLeast(form.budgetTotal, existing.budgetSpent)) return "Ngân sách không được thấp hơn số điểm ngân sách đã sử dụng.";
    const limit = Number(form.recipientLimit);
    if (form.limited && (!/^\d+$/.test(form.recipientLimit) || limit < 1 || limit > 2_147_483_647)) {
      return "Số người nhận thưởng phải là số nguyên dương hợp lệ.";
    }
    if (existing?.lockedFields && existing.maxRewardRecipients != null && limit < existing.maxRewardRecipients) {
      return "Chỉ có thể tăng số suất sau khi nhiệm vụ đã kích hoạt.";
    }
  }
  if (step === 3) {
    const structureError = validateChallengeMilestones(milestones, form.targetValue);
    if (structureError) return structureError;

    const hasRewardInput = milestones.some((milestone) =>
      (milestone.rewardPoints !== undefined && milestone.rewardPoints.trim() !== "") ||
      milestone.rewardTurns !== undefined,
    );
    let hasPositiveReward = false;
    for (const [index, milestone] of milestones.entries()) {
      if (milestone.rewardPoints !== undefined && milestone.rewardPoints.trim() !== "") {
        const points = Number(milestone.rewardPoints);
        if (!Number.isFinite(points) || points < 0) return `Điểm thưởng tại mốc ${index + 1} phải là số không âm.`;
        if (points > 0) hasPositiveReward = true;
      }
      if (milestone.rewardTurns !== undefined) {
        if (!Number.isInteger(milestone.rewardTurns) || milestone.rewardTurns < 0 || milestone.rewardTurns > 1000) {
          return `Lượt chơi thưởng tại mốc ${index + 1} phải là số nguyên từ 0 đến 1.000.`;
        }
        if (milestone.rewardTurns > 0) hasPositiveReward = true;
      }
    }
    if (hasRewardInput && !hasPositiveReward) {
      return "Để bật thưởng theo mốc, hãy đặt điểm hoặc lượt chơi lớn hơn 0 ở ít nhất một mốc.";
    }
  }
  return "";
}

function campaignGoal(form: Form) {
  const value = Number(form.targetValue).toLocaleString("vi-VN", { maximumFractionDigits: 4 });
  if (form.type === "ORDER_COUNT") return `${value} đơn hàng`;
  if (form.type === "DAILY_CHECKIN") return `${value} ngày điểm danh`;
  return `${value} ₫ chi tiêu`;
}

function formatRewardParts(points: string | undefined, turns: number | undefined) {
  const parts: string[] = [];
  if (points !== undefined && Number(points) > 0) {
    parts.push(`${Number(points).toLocaleString("vi-VN", { maximumFractionDigits: 12 })} điểm`);
  }
  if (turns !== undefined && turns > 0) {
    parts.push(`${turns.toLocaleString("vi-VN")} lượt chơi`);
  }
  return parts.length ? parts.join(" + ") : "Không có thưởng";
}

function milestoneRewardSummary(
  milestone: ChallengeMilestoneInput,
  index: number,
  form: Form,
  milestones: ChallengeMilestoneInput[],
) {
  const isFinal = index === milestones.length - 1;
  const points = milestone.rewardPoints?.trim()
    ? milestone.rewardPoints
    : isFinal && form.rewardMode !== "GAME_TURNS"
      ? form.rewardPoints
      : undefined;
  const turns = milestone.rewardTurns !== undefined
    ? milestone.rewardTurns
    : isFinal && form.rewardMode !== "POINTS"
      ? Number(form.rewardTurns)
      : undefined;
  return formatRewardParts(points, turns);
}

function finalRewardSummary(form: Form, milestones: ChallengeMilestoneInput[]) {
  const finalIndex = milestones.length - 1;
  return milestoneRewardSummary(milestones[finalIndex] ?? {
    thresholdValue: form.targetValue,
    title: "Mốc cuối",
    description: "",
  }, finalIndex, form, milestones);
}

export function MerchantChallengeEditorPage() {
  const { challengeId = "" } = useParams();
  const id = Number(challengeId);
  const isNew = challengeId.length === 0;
  const token = useToken();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(empty);
  const [milestones, setMilestones] = useState<ChallengeMilestoneInput[]>(() => buildDefaultChallengeMilestones(empty.type, empty.targetValue));
  const [milestonesTouched, setMilestonesTouched] = useState(false);
  const [milestoneNotice, setMilestoneNotice] = useState("");
  const [formChallengeId, setFormChallengeId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const resource = useResource(
    () => isNew ? Promise.resolve(null) : api.getMerchantChallenge(id, token, 1, 20),
    [isNew, id, token],
  );
  const gamesRes = useResource(
    () => gameApi.listMerchantCampaigns({ limit: 50 }, token),
    [token],
  );
  const gameCampaigns = gamesRes.data?.items ?? [];
  const challenge = resource.data?.challenge;
  const locked = Boolean(challenge?.lockedFields);
  const canIncreaseLimit = Boolean(challenge?.effectiveStatus === "ACTIVE" &&
    challenge.maxRewardRecipients != null && new Date(challenge.startsAt) <= new Date());

  useEffect(() => {
    if (challenge) {
      setForm(toForm(challenge));
      setMilestones(challenge.milestones?.map(({ thresholdValue, title, description, rewardPoints, rewardTurns }) => ({
        thresholdValue,
        title,
        description,
        ...(rewardPoints !== undefined ? { rewardPoints } : {}),
        ...(rewardTurns !== undefined ? { rewardTurns } : {}),
      }))
        ?? buildDefaultChallengeMilestones(challenge.type, challenge.targetValue));
      setMilestonesTouched(true);
      setMilestoneNotice("");
      setFormChallengeId(challenge.id);
    }
  }, [challenge]);

  function update<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateTarget(value: string) {
    update("targetValue", value);
    if (!milestonesTouched) {
      setMilestones(buildDefaultChallengeMilestones(form.type, value));
      setMilestoneNotice(value ? "Các mốc đã được cập nhật theo mục tiêu mới." : "");
      return;
    }
    const result = reconcileChallengeMilestonesForTarget(milestones, value);
    setMilestones(result.milestones);
    setMilestoneNotice(result.droppedCount
      ? `Đã bỏ ${result.droppedCount} mốc vượt mục tiêu mới; mốc cuối đã được cập nhật.`
      : "Mốc cuối đã được cập nhật theo mục tiêu mới.");
  }

  function updateType(value: ChallengeType) {
    update("type", value);
    setMilestones(buildDefaultChallengeMilestones(value, form.targetValue));
    setMilestonesTouched(false);
    setMilestoneNotice("Đã tạo lại các mốc theo loại nhiệm vụ mới; phần thưởng riêng tại từng mốc đã được xóa.");
  }

  function updateMilestones(next: ChallengeMilestoneInput[]) {
    setMilestones(next);
    setMilestonesTouched(true);
    setMilestoneNotice("");
  }

  function next() {
    const validationError = validate(step, form, challenge, milestones);
    if (validationError) { setError(validationError); return; }
    setError("");
    setStep((current) => Math.min(4, current + 1));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || confirmOpen) return;
    if (step < 4) { next(); return; }
    const invalidStep = [0, 1, 2, 3].find((index) => validate(index, form, challenge, milestones));
    if (invalidStep !== undefined) { setError(validate(invalidStep, form, challenge, milestones)); setStep(invalidStep); return; }
    setError("");
    setConfirmOpen(true);
  }

  async function saveConfirmed() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const dates = { startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString() };
      const maxRewardRecipients = form.limited ? Number(form.recipientLimit) : null;
      const limitPatch = maxRewardRecipients !== (challenge?.maxRewardRecipients ?? null) ? { maxRewardRecipients } : {};
      const budgetPatch = challenge && form.budgetTotal === trimDecimal(challenge.budgetTotal)
        ? {} : { budgetTotal: form.budgetTotal };
      const rewardPayload = {
        rewardMode: form.rewardMode,
        rewardPoints: form.rewardMode === "GAME_TURNS" ? "0" : form.rewardPoints,
        rewardTurns: form.rewardMode === "POINTS" ? 0 : Number(form.rewardTurns || 0),
        gameCampaignId: form.rewardMode === "POINTS" || !form.gameCampaignId ? null : Number(form.gameCampaignId),
        requireConsecutive: form.type === "DAILY_CHECKIN" ? form.requireConsecutive : false,
      };
      const saved = isNew
        ? await api.createMerchantChallenge({
          title: form.title.trim(), description: form.description, type: form.type,
          targetValue: form.targetValue, ...rewardPayload, budgetTotal: form.budgetTotal,
          ...dates, isFeatured: form.isFeatured, milestones, maxRewardRecipients, status: "DRAFT",
        } satisfies CreateChallengeInput, token)
        : await api.updateMerchantChallenge(id, (locked ? {
          title: form.title.trim(), description: form.description, ...budgetPatch,
          endsAt: dates.endsAt, isFeatured: form.isFeatured, milestones, ...limitPatch,
        } : {
          title: form.title.trim(), description: form.description, type: form.type,
          targetValue: form.targetValue, ...rewardPayload, ...budgetPatch,
          ...dates, isFeatured: form.isFeatured, milestones, ...limitPatch,
        }) satisfies UpdateChallengeInput, token);
      navigate(`/merchant/challenges/${saved.challenge.id}`);
    } catch (reason) {
      setError(translateChallengeError(reason instanceof Error ? reason.message : "INVALID_INPUT"));
    } finally {
      setBusy(false);
    }
  }

  if (!isNew && (resource.loading || formChallengeId !== id)) {
    if (!resource.loading && resource.error) {
      return (
        <Alert
          type="error"
          showIcon
          message={translateChallengeError(resource.error)}
          action={<Button size="small" onClick={resource.reload}>Thử lại</Button>}
        />
      );
    }
    if (!resource.loading && !challenge) {
      return (
        <Alert
          type="error"
          showIcon
          message="Không tìm thấy nhiệm vụ."
          action={<Button size="small" onClick={resource.reload}>Thử lại</Button>}
        />
      );
    }
    return (
      <div className="flex min-h-60 items-center justify-center">
        <Spin size="large" />
      </div>
    );
  }

  const titles = ["Thông tin nhiệm vụ", "Mục tiêu và điểm thưởng", "Thời hạn và ngân sách", "Các mốc tiến độ", "Rà soát nhiệm vụ"];
  const descriptions = [
    "Đặt tên ngắn gọn để thành viên dễ hiểu nhiệm vụ cần làm.",
    "Chọn mục tiêu và phần thưởng mặc định cho mốc cuối; có thể đặt thưởng riêng ở từng mốc.",
    "Chọn thời gian chạy và ngân sách dành cho chiến dịch.",
    "Thiết kế từng cột mốc để thành viên nhìn rõ hành trình hoàn thành.",
    isNew
      ? "Kiểm tra cấu hình trước khi lưu nhiệm vụ dưới dạng bản nháp."
      : "Kiểm tra lại cấu hình và thay đổi trước khi lưu nhiệm vụ.",
  ];
  const recipientSlotsIncrease = Boolean(challenge && canIncreaseLimit && form.limited && challenge.maxRewardRecipients !== null && Number(form.recipientLimit) > challenge.maxRewardRecipients);
  const budgetIncrease = Boolean(challenge && decimalAtLeast(form.budgetTotal, challenge.budgetTotal) && !decimalAtLeast(challenge.budgetTotal, form.budgetTotal));
  const editEffects = [
    recipientSlotsIncrease ? " Tăng số suất có thể đưa thành viên đang hết suất vào hàng chờ xét thưởng." : "",
    budgetIncrease ? " Tăng ngân sách có thể giúp cấp thưởng cho thành viên đang chờ ngân sách." : "",
  ].join("");

  const selectClass =
    "h-8 w-full rounded-md border border-[#d9d9d9] bg-white px-2.5 text-sm text-stone-800 outline-none transition focus:border-[#356b43] disabled:cursor-not-allowed disabled:bg-stone-100 disabled:text-stone-400";

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5 pb-8">
      <div>
        <Link
          to={isNew ? "/merchant/challenges" : `/merchant/challenges/${id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-[#315e3d]"
        >
          <ArrowLeft size={15} /> Quay lại
        </Link>
      </div>

      <div>
        <Typography.Title level={3} style={{ margin: 0 }}>
          {isNew ? "Tạo nhiệm vụ" : "Chỉnh sửa nhiệm vụ"}
        </Typography.Title>
        <Typography.Text type="secondary">
          {isNew ? "Thiết lập chiến dịch mới theo từng bước." : challenge?.title}
        </Typography.Text>
      </div>

      {locked ? (
        <Alert
          type="warning"
          showIcon
          title="Nhiệm vụ đã có tiến độ hoặc được kích hoạt. Loại, mục tiêu, điểm thưởng và ngày bắt đầu đã khóa."
        />
      ) : null}

      <form onSubmit={(event) => void submit(event)} className="flex flex-col gap-4">
        <ChallengeEditorStep activeStep={step} title={titles[step]} description={descriptions[step]}>
          {step === 0 && (
            <>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-stone-600">Tiêu đề</span>
                <Input
                  autoFocus
                  required
                  maxLength={120}
                  value={form.title}
                  onChange={(event) => update("title", event.target.value)}
                  placeholder="Ví dụ: Mộc thân quen — 3 đơn hàng"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-stone-600">Mô tả</span>
                <Input.TextArea
                  rows={4}
                  maxLength={500}
                  value={form.description}
                  onChange={(event) => update("description", event.target.value)}
                  placeholder="Mô tả ngắn về nhiệm vụ và cách hoàn thành."
                />
              </label>
            </>
          )}

          {step === 1 && (
            <>
              {milestoneNotice ? <Alert type="info" showIcon title={milestoneNotice} /> : null}
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-stone-600">Loại nhiệm vụ</span>
                <select
                  className={selectClass}
                  disabled={locked}
                  value={form.type}
                  onChange={(event) => updateType(event.target.value as ChallengeType)}
                >
                  <option value="ORDER_COUNT">Số đơn hàng</option>
                  <option value="DAILY_CHECKIN">Điểm danh hằng ngày</option>
                  <option value="SPEND_TOTAL">Tổng chi tiêu</option>
                </select>
              </label>
              {form.type === "DAILY_CHECKIN" && (
                <div className="rounded-lg border border-stone-200 px-3 py-2.5">
                  <Checkbox
                    disabled={locked}
                    checked={form.requireConsecutive}
                    onChange={(event) => update("requireConsecutive", event.target.checked)}
                  >
                    Yêu cầu điểm danh liên tiếp (đứt chuỗi sẽ tính lại từ 1)
                  </Checkbox>
                </div>
              )}
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-stone-600">Mục tiêu</span>
                  <Input
                    disabled={locked}
                    type="number"
                    min="1"
                    step="1"
                    value={form.targetValue}
                    onChange={(event) => updateTarget(event.target.value)}
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-stone-600">Hình thức thưởng cuối</span>
                  <select
                    className={selectClass}
                    disabled={locked}
                    value={form.rewardMode}
                    onChange={(event) => update("rewardMode", event.target.value as ChallengeRewardMode)}
                  >
                    <option value="POINTS">Chỉ thưởng điểm</option>
                    <option value="GAME_TURNS">Chỉ thưởng lượt chơi minigame</option>
                    <option value="BOTH">Cả điểm và lượt chơi minigame</option>
                  </select>
                </label>
                {form.rewardMode !== "GAME_TURNS" && (
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-stone-600">
                      Điểm thưởng cuối nhiệm vụ
                    </span>
                    <Input
                      disabled={locked}
                      type="number"
                      min="0.000000000001"
                      step="any"
                      value={form.rewardPoints}
                      onChange={(event) => update("rewardPoints", event.target.value)}
                    />
                  </label>
                )}
                {form.rewardMode !== "POINTS" && (
                  <>
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-semibold text-stone-600">
                        Số lượt chơi thưởng
                      </span>
                      <Input
                        disabled={locked}
                        type="number"
                        min="1"
                        step="1"
                        value={form.rewardTurns}
                        onChange={(event) => update("rewardTurns", event.target.value)}
                      />
                    </label>
                    <label className="block sm:col-span-2">
                      <span className="mb-1.5 block text-xs font-semibold text-stone-600">
                        Chiến dịch minigame nhận lượt
                      </span>
                      <select
                        className={selectClass}
                        disabled={locked}
                        value={form.gameCampaignId}
                        onChange={(event) => update("gameCampaignId", event.target.value)}
                      >
                        <option value="">Tự động chọn minigame đang chạy (ưu tiên chiến dịch nổi bật)</option>
                        {gameCampaigns.map((g) => (
                          <option key={g.id} value={String(g.id)}>
                            {g.title}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
              </div>
              <Alert
                type="info"
                title="Phần thưởng này áp dụng ở mốc cuối. Có thể đặt thêm điểm hoặc lượt chơi riêng cho từng mốc ở bước tiếp theo; ngân sách tổng áp dụng cho phần thưởng điểm."
              />
            </>
          )}

          {step === 2 && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-stone-600">Ngày bắt đầu</span>
                  <Input
                    disabled={locked}
                    type="datetime-local"
                    value={form.startsAt}
                    onChange={(event) => update("startsAt", event.target.value)}
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-stone-600">Ngày kết thúc</span>
                  <Input
                    type="datetime-local"
                    value={form.endsAt}
                    onChange={(event) => update("endsAt", event.target.value)}
                  />
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-xs font-semibold text-stone-600">
                    Ngân sách tổng (điểm)
                  </span>
                  <Input
                    type="number"
                    min="0"
                    step="any"
                    value={form.budgetTotal}
                    onChange={(event) => update("budgetTotal", event.target.value)}
                  />
                </label>
                {!locked && (
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-stone-600">Giới hạn thưởng</span>
                    <select
                      className={selectClass}
                      value={form.limited ? "limited" : "unlimited"}
                      onChange={(event) => update("limited", event.target.value === "limited")}
                    >
                      <option value="unlimited">Không giới hạn</option>
                      <option value="limited">Giới hạn số người nhận</option>
                    </select>
                  </label>
                )}
                {form.limited && (
                  <label className="block">
                    <span className="mb-1.5 block text-xs font-semibold text-stone-600">
                      Số người nhận thưởng tối đa
                    </span>
                    <Input
                      type="number"
                      min={locked ? challenge?.maxRewardRecipients ?? 1 : 1}
                      max={2_147_483_647}
                      step="1"
                      disabled={locked && !canIncreaseLimit}
                      value={form.recipientLimit}
                      onChange={(event) => update("recipientLimit", event.target.value)}
                    />
                  </label>
                )}
              </div>
              {challenge && (
                <Typography.Text type="secondary" className="block text-xs">
                  Đã sử dụng {Number(challenge.budgetSpent).toLocaleString("vi-VN")} điểm · Còn{" "}
                  {Number(challenge.budgetRemaining).toLocaleString("vi-VN")} điểm.
                </Typography.Text>
              )}
              {canIncreaseLimit && (
                <Typography.Text type="secondary" className="block text-xs">
                  Tăng số suất sẽ đưa thành viên đã đạt mục tiêu nhưng hết suất vào hàng chờ xét thưởng theo thứ tự hoàn thành.
                </Typography.Text>
              )}
              <div className="rounded-lg border border-stone-200 px-3 py-2.5">
                <Checkbox
                  checked={form.isFeatured}
                  onChange={(event) => update("isFeatured", event.target.checked)}
                >
                  Nổi bật trên cửa hàng
                </Checkbox>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              {milestoneNotice ? <Alert type="info" showIcon title={milestoneNotice} /> : null}
              <ChallengeMilestoneEditor
                milestones={milestones}
                targetValue={form.targetValue}
                type={form.type}
                locked={locked}
                onChange={updateMilestones}
              />
            </>
          )}

          {step === 4 && (
            <>
              <Card size="small" className="bg-stone-50">
                <Descriptions size="small" column={{ xs: 1, sm: 2 }} bordered>
                  <Descriptions.Item label="Tên nhiệm vụ" span={2}>
                    <span className="font-semibold text-stone-900">{form.title || "Chưa đặt tên"}</span>
                  </Descriptions.Item>
                  <Descriptions.Item label="Loại">{challengeTypeLabel(form.type)}</Descriptions.Item>
                  <Descriptions.Item label="Mục tiêu">{campaignGoal(form)}</Descriptions.Item>
                  <Descriptions.Item label="Thưởng ở mốc cuối">
                    {finalRewardSummary(form, milestones)}
                  </Descriptions.Item>
                  <Descriptions.Item label="Ngân sách">
                    {Number(form.budgetTotal).toLocaleString("vi-VN")} điểm
                  </Descriptions.Item>
                  <Descriptions.Item label="Số suất thưởng cuối">
                    {form.limited ? Number(form.recipientLimit).toLocaleString("vi-VN") : "Không giới hạn"}
                  </Descriptions.Item>
                  <Descriptions.Item label="Thời gian">
                    {form.startsAt ? new Date(form.startsAt).toLocaleString("vi-VN") : "Chưa chọn"} →{" "}
                    {form.endsAt ? new Date(form.endsAt).toLocaleString("vi-VN") : "Chưa chọn"}
                  </Descriptions.Item>
                </Descriptions>

                <div className="mt-4 border-t border-stone-200 pt-4">
                  <div className="flex items-center justify-between gap-3">
                    <Typography.Text strong>Hành trình tiến độ</Typography.Text>
                    <Typography.Text type="secondary" className="text-xs">
                      {milestones.length} mốc · thưởng điểm dùng chung ngân sách
                    </Typography.Text>
                  </div>
                  <ol className="mt-3 grid gap-2 sm:grid-cols-2">
                    {milestones.map((milestone, index) => (
                      <li
                        key={`${index}-${milestone.thresholdValue}`}
                        className="rounded-lg border border-stone-200 bg-white px-3 py-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <Tag color={index === milestones.length - 1 ? "green" : "default"} style={{ margin: 0 }}>
                            {index + 1}
                          </Tag>
                          <span className="text-sm font-semibold text-stone-800">
                            {milestone.title || `Mốc ${index + 1}`}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-stone-500">
                          {campaignGoal({ ...form, targetValue: milestone.thresholdValue })}
                        </p>
                        <p className="mt-0.5 text-xs font-medium text-[#315e3d]">
                          Thưởng: {milestoneRewardSummary(milestone, index, form, milestones)}
                        </p>
                        {milestone.description ? (
                          <p className="mt-1 text-xs text-stone-500">{milestone.description}</p>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                </div>
              </Card>
              <Alert
                type="success"
                showIcon
                icon={<Check size={16} />}
                title={
                  isNew
                    ? "Nhiệm vụ mới sẽ được lưu thành bản nháp. Hãy kích hoạt riêng sau khi kiểm tra xong."
                    : "Kiểm tra lại thay đổi trước khi lưu nhiệm vụ."
                }
              />
            </>
          )}
        </ChallengeEditorStep>

        {error ? <Alert type="error" showIcon title={error} role="alert" /> : null}

        <div className="flex flex-col-reverse justify-between gap-3 sm:flex-row">
          <Button
            size="large"
            disabled={step === 0 || busy}
            onClick={() => {
              setError("");
              setStep((current) => Math.max(0, current - 1));
            }}
          >
            Quay lại
          </Button>
          {step < 4 ? (
            <Button
              key="next"
              type="primary"
              size="large"
              disabled={busy}
              icon={<ArrowRight size={16} />}
              iconPlacement="end"
              onClick={(event) => {
                event.preventDefault();
                next();
              }}
            >
              Tiếp tục
            </Button>
          ) : (
            <Button key="save" type="primary" size="large" htmlType="submit" loading={busy}>
              {busy ? "Đang lưu…" : isNew ? "Lưu bản nháp" : "Lưu thay đổi"}
            </Button>
          )}
        </div>
      </form>
      <ConfirmActionDialog
        open={confirmOpen}
        onOpenChange={(nextOpen) => {
          setConfirmOpen(nextOpen);
          if (!nextOpen) setError("");
        }}
        title={isNew ? "Lưu nhiệm vụ nháp?" : "Lưu thay đổi nhiệm vụ?"}
        description={isNew
          ? `Tạo nhiệm vụ “${form.title.trim()}” ở trạng thái bản nháp. Nhiệm vụ chưa nhận tiến độ cho đến khi được kích hoạt.`
          : `Cập nhật cấu hình mới cho nhiệm vụ “${form.title.trim() || challenge?.title}”. Trạng thái hiện tại được giữ nguyên.${editEffects}`}
        confirmLabel={isNew ? "Lưu bản nháp" : "Lưu thay đổi"}
        busy={busy}
        error={error}
        onConfirm={() => void saveConfirmed()}
      />
    </div>
  );
}
