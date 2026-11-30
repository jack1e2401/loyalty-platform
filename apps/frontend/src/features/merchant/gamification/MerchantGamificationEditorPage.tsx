import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Button,
  Card,
  Input,
  InputNumber,
  Select,
  Space,
  Switch,
  Tabs,
  Tag,
  Typography,
  message,
} from "antd";
import { ArrowLeft, FloppyDisk, Play, Sparkle } from "@phosphor-icons/react";
import { createCommerceClient } from "../../../api/commerce-http";
import { createGamificationClient, translateGamificationError } from "../../../api/gamification-client";
import type {
  GameCampaignDto,
  GameFloatingPosition,
  GamePrizeInput,
  GameProbabilityMode,
  GameType,
} from "../../../api/gamification-types";
import { useResource } from "../../../api/useResource";
import { ConfirmActionDialog } from "../../../components/ui/ConfirmActionDialog";
import { RichTextEditor } from "../../../components/ui/RichTextEditor";
import { GiftBoxStage } from "../../gamification/GiftBoxStage";
import { LuckyWheelStage, type StagePrizeItem } from "../../gamification/LuckyWheelStage";
import { ScratchCardStage } from "../../gamification/ScratchCardStage";
import { useToken } from "../merchant-page-support";
import { MerchantGamificationPrizeList, type RewardOption } from "./MerchantGamificationPrizeList";

const api = createGamificationClient();
const commerce = createCommerceClient(import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000");

const DEFAULT_PRIZES: GamePrizeInput[] = [
  { sortOrder: 0, label: "+50 Điểm", colorHex: "#E11D48", prizeType: "POINTS", pointsAmount: "50", loyaltyRewardId: null, weight: 25, virtualStock: null, maxAwards: null },
  { sortOrder: 1, label: "Chúc may mắn", colorHex: "#FDE68A", prizeType: "NO_PRIZE", pointsAmount: null, loyaltyRewardId: null, weight: 35, virtualStock: null, maxAwards: null },
  { sortOrder: 2, label: "+100 Điểm", colorHex: "#F97316", prizeType: "POINTS", pointsAmount: "100", loyaltyRewardId: null, weight: 15, virtualStock: null, maxAwards: null },
  { sortOrder: 3, label: "+20 Điểm", colorHex: "#10B981", prizeType: "POINTS", pointsAmount: "20", loyaltyRewardId: null, weight: 25, virtualStock: null, maxAwards: null },
];

function localDateTimeValue(iso?: string) {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

async function uploadMediaImage(file: File, token: string): Promise<string> {
  const baseUrl = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000";
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`${baseUrl}/api/merchant/media/upload`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });
  const payload = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
  if (!res.ok || !payload?.url) throw new Error(payload?.error ?? "UPLOAD_FAILED");
  return payload.url;
}

export function MerchantGamificationEditorPage() {
  const { campaignId } = useParams();
  const isNew = !campaignId;
  const numericId = Number(campaignId);
  const navigate = useNavigate();
  const token = useToken();

  const [campaign, setCampaign] = useState<GameCampaignDto | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [rulesHtml, setRulesHtml] = useState("<p>Tham gia quay thưởng mỗi ngày để nhận điểm và voucher ưu đãi.</p>");
  const [gameType, setGameType] = useState<GameType>("LUCKY_WHEEL");
  const [probabilityMode, setProbabilityMode] = useState<GameProbabilityMode>("BY_WEIGHT");
  const [primaryColor, setPrimaryColor] = useState("#E11D48");
  const [startsAt, setStartsAt] = useState(() => localDateTimeValue());
  const [endsAt, setEndsAt] = useState(() => localDateTimeValue(new Date(Date.now() + 30 * 86400000).toISOString()));
  const [isFeatured, setIsFeatured] = useState(true);
  const [floatingEnabled, setFloatingEnabled] = useState(true);
  const [floatingPosition, setFloatingPosition] = useState<GameFloatingPosition>("RIGHT");
  const [floatingButtonLabel, setFloatingButtonLabel] = useState("Quay thưởng");
  const [initialFreeTurns, setInitialFreeTurns] = useState(1);
  const [dailyFreeTurns, setDailyFreeTurns] = useState(1);
  const [maxPlaysPerDay, setMaxPlaysPerDay] = useState<number | null>(10);
  const [turnPointCost, setTurnPointCost] = useState<number | null>(100);
  const [maxPointExchangePerDay, setMaxPointExchangePerDay] = useState<number | null>(5);
  const [pityThreshold, setPityThreshold] = useState<number | null>(5);
  const [prizes, setPrizes] = useState<GamePrizeInput[]>(DEFAULT_PRIZES);

  const [saving, setSaving] = useState(false);
  const [confirmActivate, setConfirmActivate] = useState(false);
  const [drySpinning, setDrySpinning] = useState(false);
  const [dryWinId, setDryWinId] = useState<number | null>(null);
  const [dryResultLabel, setDryResultLabel] = useState<string | null>(null);

  const rewardsRes = useResource(
    () => commerce.listMerchantVoucherDefinitions(token, { page: 1, limit: 100, status: "active" }),
    [token],
  );
  const rewards: RewardOption[] = useMemo(
    () =>
      (rewardsRes.data?.definitions ?? []).map((r) => ({
        id: r.id,
        title: r.title,
        type: r.type,
        pointsCost: String(r.pointsCost),
      })),
    [rewardsRes.data],
  );

  const detailRes = useResource(
    () => (!isNew && Number.isFinite(numericId) ? api.getMerchantCampaign(numericId, token) : Promise.resolve(null)),
    [isNew, numericId, token],
  );

  useEffect(() => {
    const c = detailRes.data?.campaign;
    if (!c) return;
    setCampaign(c);
    setTitle(c.title);
    setDescription(c.description ?? "");
    setRulesHtml(c.rulesHtml ?? "");
    setGameType(c.gameType);
    setProbabilityMode(c.probabilityMode);
    setPrimaryColor(c.themeConfig?.primaryColor ?? "#E11D48");
    setStartsAt(localDateTimeValue(c.startsAt));
    setEndsAt(localDateTimeValue(c.endsAt));
    setIsFeatured(c.isFeatured);
    setFloatingEnabled(c.floatingButtonEnabled);
    setFloatingPosition(c.floatingButtonPosition);
    setFloatingButtonLabel(c.floatingButtonLabel ?? "");
    setInitialFreeTurns(c.initialFreeTurns);
    setDailyFreeTurns(c.dailyFreeTurns);
    setMaxPlaysPerDay(c.maxPlaysPerDay);
    setTurnPointCost(c.turnPointCost);
    setMaxPointExchangePerDay(c.maxPointExchangePerDay);
    setPityThreshold(c.pityThreshold);
    if (c.prizes?.length) {
      setPrizes(
        c.prizes.map((p) => ({
          id: p.id,
          sortOrder: p.sortOrder,
          label: p.label,
          colorHex: p.colorHex,
          imageUrl: p.imageUrl,
          prizeType: p.prizeType,
          pointsAmount: p.pointsAmount,
          loyaltyRewardId: p.loyaltyRewardId,
          weight: p.weight,
          virtualStock: p.virtualStock,
          maxAwards: p.maxAwards,
        })),
      );
    }
  }, [detailRes.data]);

  const locked = Boolean(campaign?.lockedFields);

  const stagePrizes: StagePrizeItem[] = useMemo(
    () =>
      prizes.map((p, idx) => ({
        id: p.id ?? -(idx + 1),
        label: p.label || `Ô #${idx + 1}`,
        colorHex: p.colorHex,
        imageUrl: p.imageUrl ?? null,
        prizeType: p.prizeType,
      })),
    [prizes],
  );

  async function handleSaveAll(): Promise<GameCampaignDto | null> {
    if (!title.trim()) {
      message.warning("Vui lòng nhập tên chiến dịch minigame.");
      return null;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim() || null,
        rulesHtml,
        gameType,
        probabilityMode,
        initialFreeTurns,
        dailyFreeTurns,
        maxPlaysPerDay,
        turnPointCost,
        maxPointExchangePerDay,
        pityThreshold,
        floatingButtonEnabled: floatingEnabled,
        floatingButtonPosition: floatingPosition,
        floatingButtonLabel: floatingButtonLabel.trim() || null,
        themeConfig: { primaryColor },
        isFeatured,
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
      };

      let targetId = campaign?.id;
      if (isNew || !targetId) {
        const created = await api.createMerchantCampaign(payload, token);
        targetId = created.campaign.id;
      } else {
        const updatePayload = locked
          ? {
              title: payload.title,
              description: payload.description,
              rulesHtml: payload.rulesHtml,
              maxPlaysPerDay: payload.maxPlaysPerDay,
              maxPointExchangePerDay: payload.maxPointExchangePerDay,
              pityThreshold: payload.pityThreshold,
              floatingButtonEnabled: payload.floatingButtonEnabled,
              floatingButtonPosition: payload.floatingButtonPosition,
              floatingButtonLabel: payload.floatingButtonLabel,
              themeConfig: payload.themeConfig,
              isFeatured: payload.isFeatured,
              endsAt: payload.endsAt,
            }
          : payload;
        await api.updateMerchantCampaign(targetId, updatePayload, token);
      }

      const withPrizes = await api.replaceCampaignPrizes(
        targetId,
        prizes.map((p, idx) => ({ ...p, sortOrder: idx })),
        token,
      );
      setCampaign(withPrizes.campaign);
      message.success("Đã lưu chiến dịch và cơ cấu giải thưởng.");
      if (isNew) {
        navigate(`/merchant/gamification/${targetId}/edit`, { replace: true });
      }
      return withPrizes.campaign;
    } catch (err) {
      message.error(translateGamificationError(err instanceof Error ? err.message : "INVALID_INPUT"));
      return null;
    } finally {
      setSaving(false);
    }
  }

  async function handleDryRun() {
    if (drySpinning) return;
    setDryResultLabel(null);
    if (campaign?.id) {
      try {
        const res = await api.dryRunCampaign(campaign.id, token);
        setDryWinId(res.prizeId);
        setDrySpinning(true);
      } catch (err) {
        message.error(translateGamificationError(err instanceof Error ? err.message : "INVALID_INPUT"));
      }
    } else {
      const picked = stagePrizes[Math.floor(Math.random() * stagePrizes.length)];
      setDryWinId(picked.id);
      setDrySpinning(true);
    }
  }

  async function handleConfirmActivate() {
    const saved = await handleSaveAll();
    if (!saved) {
      setConfirmActivate(false);
      return;
    }
    try {
      const activated = await api.setCampaignStatus(saved.id, "ACTIVE", token);
      setCampaign(activated.campaign);
      message.success("Minigame đã được kích hoạt!");
      setConfirmActivate(false);
    } catch (err) {
      message.error(translateGamificationError(err instanceof Error ? err.message : "INVALID_INPUT"));
    }
  }

  const PreviewStage =
    gameType === "SCRATCH_CARD"
      ? ScratchCardStage
      : gameType === "GIFT_BOX"
        ? GiftBoxStage
        : LuckyWheelStage;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/merchant/gamification">
            <Button icon={<ArrowLeft size={15} />}>Quay lại</Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <Typography.Title level={3} style={{ margin: 0 }}>
                {isNew ? "Tạo minigame mới" : campaign?.title || "Chỉnh sửa minigame"}
              </Typography.Title>
              {campaign ? <Tag color={campaign.status === "ACTIVE" ? "success" : "default"}>{campaign.status}</Tag> : null}
            </div>
          </div>
        </div>
        <Space>
          <Button type="default" loading={saving} icon={<FloppyDisk size={16} />} onClick={handleSaveAll}>
            Lưu nháp & giải thưởng
          </Button>
          {campaign?.status !== "ACTIVE" && campaign?.status !== "ENDED" ? (
            <Button type="primary" icon={<Play size={16} />} onClick={() => setConfirmActivate(true)}>
              Lưu & Kích hoạt
            </Button>
          ) : null}
        </Space>
      </div>

      {locked ? (
        <Alert
          type="warning"
          showIcon
          message="Chiến dịch đã từng kích hoạt: loại game, chế độ xác suất, giá đổi lượt và lượt miễn phí cơ bản đã được khóa để đảm bảo công bằng."
        />
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card>
            <Tabs
              items={[
                {
                  key: "general",
                  label: "1. Thông tin & Thể lệ",
                  children: (
                    <div className="space-y-4">
                      <div>
                        <div className="mb-1 text-xs font-semibold text-stone-700">Tên chiến dịch *</div>
                        <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="VD: Vòng quay Mùa Hè rực rỡ" />
                      </div>
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <div className="mb-1 text-xs font-semibold text-stone-700">Loại minigame</div>
                          <Select<GameType>
                            style={{ width: "100%" }}
                            disabled={locked}
                            value={gameType}
                            onChange={setGameType}
                            options={[
                              { value: "LUCKY_WHEEL", label: "Vòng quay may mắn" },
                              { value: "SCRATCH_CARD", label: "Thẻ cào may mắn" },
                              { value: "GIFT_BOX", label: "Hộp quà bí ẩn" },
                            ]}
                          />
                        </div>
                        <div>
                          <div className="mb-1 text-xs font-semibold text-stone-700">Màu chủ đạo</div>
                          <div className="flex items-center gap-2">
                            <input type="color" value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} className="h-8 w-10 cursor-pointer rounded border border-stone-300" />
                            <Input value={primaryColor} onChange={(e) => setPrimaryColor(e.target.value)} />
                          </div>
                        </div>
                        <div>
                          <div className="mb-1 text-xs font-semibold text-stone-700">Bắt đầu</div>
                          <Input type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
                        </div>
                        <div>
                          <div className="mb-1 text-xs font-semibold text-stone-700">Kết thúc</div>
                          <Input type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
                        </div>
                      </div>
                      <div>
                        <div className="mb-1 text-xs font-semibold text-stone-700">Mô tả ngắn</div>
                        <Input.TextArea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
                      </div>
                      <div className="grid grid-cols-1 gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3 sm:grid-cols-3">
                        <div className="flex items-center justify-between sm:flex-col sm:items-start sm:gap-1">
                          <span className="text-xs font-semibold text-stone-700">Hiện nút nổi Storefront</span>
                          <Switch checked={floatingEnabled} onChange={setFloatingEnabled} />
                        </div>
                        <div>
                          <div className="mb-1 text-xs font-semibold text-stone-700">Vị trí nút nổi</div>
                          <Select<GameFloatingPosition>
                            style={{ width: "100%" }}
                            value={floatingPosition}
                            onChange={setFloatingPosition}
                            options={[
                              { value: "RIGHT", label: "Góc phải" },
                              { value: "LEFT", label: "Góc trái" },
                            ]}
                          />
                        </div>
                        <div>
                          <div className="mb-1 text-xs font-semibold text-stone-700">Nhãn nút nổi</div>
                          <Input value={floatingButtonLabel} onChange={(e) => setFloatingButtonLabel(e.target.value)} placeholder="Quay thưởng" />
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Switch checked={isFeatured} onChange={setIsFeatured} />
                        <span className="text-sm text-stone-700">Đặt làm chiến dịch nổi bật mặc định trên Storefront</span>
                      </div>
                      <div>
                        <div className="mb-1 text-xs font-semibold text-stone-700">Thể lệ chi tiết (Rich Text)</div>
                        <RichTextEditor
                          value={rulesHtml}
                          onChange={setRulesHtml}
                          onUploadImage={(file) => uploadMediaImage(file, token)}
                          placeholder="Nhập thể lệ tham gia, điều kiện nhận thưởng..."
                          minHeight={160}
                        />
                      </div>
                    </div>
                  ),
                },
                {
                  key: "turns",
                  label: "2. Lượt chơi & Xác suất",
                  children: (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <div className="mb-1 text-xs font-semibold text-stone-700">Chế độ tính xác suất</div>
                        <Select<GameProbabilityMode>
                          style={{ width: "100%" }}
                          disabled={locked}
                          value={probabilityMode}
                          onChange={setProbabilityMode}
                          options={[
                            { value: "BY_WEIGHT", label: "Theo trọng số (Weight)" },
                            { value: "BY_REMAINING_STOCK", label: "Theo tồn kho còn lại" },
                          ]}
                        />
                      </div>
                      <div>
                        <div className="mb-1 text-xs font-semibold text-stone-700">Bảo hiểm Pity (số lượt trượt tối đa)</div>
                        <InputNumber style={{ width: "100%" }} min={1} max={100} value={pityThreshold} onChange={setPityThreshold} placeholder="Không bật" />
                      </div>
                      <div>
                        <div className="mb-1 text-xs font-semibold text-stone-700">Lượt miễn phí khởi tạo</div>
                        <InputNumber style={{ width: "100%" }} disabled={locked} min={0} max={100} value={initialFreeTurns} onChange={(v) => setInitialFreeTurns(Number(v ?? 0))} />
                      </div>
                      <div>
                        <div className="mb-1 text-xs font-semibold text-stone-700">Lượt miễn phí mỗi ngày</div>
                        <InputNumber style={{ width: "100%" }} disabled={locked} min={0} max={100} value={dailyFreeTurns} onChange={(v) => setDailyFreeTurns(Number(v ?? 0))} />
                      </div>
                      <div>
                        <div className="mb-1 text-xs font-semibold text-stone-700">Số điểm để đổi 1 lượt</div>
                        <InputNumber style={{ width: "100%" }} disabled={locked} min={1} value={turnPointCost} onChange={setTurnPointCost} placeholder="Không cho đổi điểm" />
                      </div>
                      <div>
                        <div className="mb-1 text-xs font-semibold text-stone-700">Giới hạn đổi lượt / ngày</div>
                        <InputNumber style={{ width: "100%" }} min={1} value={maxPointExchangePerDay} onChange={setMaxPointExchangePerDay} placeholder="Không giới hạn" />
                      </div>
                      <div>
                        <div className="mb-1 text-xs font-semibold text-stone-700">Giới hạn tổng lượt chơi / ngày</div>
                        <InputNumber style={{ width: "100%" }} min={1} value={maxPlaysPerDay} onChange={setMaxPlaysPerDay} placeholder="Không giới hạn" />
                      </div>
                    </div>
                  ),
                },
                {
                  key: "prizes",
                  label: `3. Giải thưởng (${prizes.length})`,
                  children: (
                    <MerchantGamificationPrizeList
                      prizes={prizes}
                      rewards={rewards}
                      probabilityMode={probabilityMode}
                      onChange={setPrizes}
                    />
                  ),
                },
              ]}
            />
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card
            className="sticky top-20"
            title={
              <div className="flex items-center gap-2">
                <Sparkle size={18} className="text-amber-500" />
                <span>Xem trước & Quay thử (Dry-run)</span>
              </div>
            }
          >
            <div className="flex flex-col items-center gap-4 py-2">
              <PreviewStage
                prizes={stagePrizes}
                winningPrizeId={dryWinId}
                spinning={drySpinning}
                primaryColor={primaryColor}
                playLabel="Quay thử ngay"
                onPlay={handleDryRun}
                onAnimationEnd={() => {
                  setDrySpinning(false);
                  const found = stagePrizes.find((p) => p.id === dryWinId);
                  if (found) setDryResultLabel(found.label);
                }}
              />
              {dryResultLabel ? (
                <Alert
                  type="success"
                  showIcon
                  message={`Kết quả quay thử: ${dryResultLabel}`}
                  description={campaign?.id ? "Đã chạy qua thuật toán backend (không trừ tồn kho thật)." : "Mô phỏng trên trình duyệt (lưu nháp để chạy Dry-run backend)."}
                />
              ) : null}
            </div>
          </Card>
        </div>
      </div>

      <ConfirmActionDialog
        open={confirmActivate}
        onOpenChange={setConfirmActivate}
        title="Lưu & Kích hoạt minigame?"
        description="Khi kích hoạt, khách hàng trên Storefront sẽ thấy nút minigame và có thể tham gia nhận thưởng thật. Một số cấu hình lượt chơi và loại game sẽ được khóa."
        confirmLabel="Xác nhận kích hoạt"
        busy={saving}
        onConfirm={handleConfirmActivate}
      />
    </div>
  );
}
