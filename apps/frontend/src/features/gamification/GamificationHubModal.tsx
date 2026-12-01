import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Alert, Button, Card, Empty, Modal, Select, Space, Spin, Statistic, Tabs, Tag, message } from "antd";
import { Coins, Gift, Sparkle, Ticket } from "@phosphor-icons/react";
import { useAuthSession } from "../../api/auth-session";
import { createGamificationClient, translateGamificationError } from "../../api/gamification-client";
import type { GameCampaignDto, MemberGameStateResponse, PlayGameResponse } from "../../api/gamification-types";
import { useResource } from "../../api/useResource";
import { RichTextContent } from "../../components/ui/RichTextContent";
import { GiftBoxStage } from "./GiftBoxStage";
import { LuckyWheelStage, type StagePrizeItem } from "./LuckyWheelStage";
import { ScratchCardStage } from "./ScratchCardStage";

const api = createGamificationClient();

interface Props {
  slug: string;
  campaigns: GameCampaignDto[];
  open: boolean;
  onClose: () => void;
}

function makeKey(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function GamificationHubModal({ slug, campaigns, open, onClose }: Props) {
  const { user, accessToken: token } = useAuthSession();
  const isMember = user?.role === "MEMBER" && Boolean(token);
  const [selectedId, setSelectedId] = useState<number>(() => campaigns[0]?.id ?? 0);
  const activeCampaign = useMemo(
    () => campaigns.find((c) => c.id === selectedId) ?? campaigns[0] ?? null,
    [campaigns, selectedId],
  );

  const [stateRevision, setStateRevision] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [pendingResult, setPendingResult] = useState<PlayGameResponse | null>(null);
  const [revealedResult, setRevealedResult] = useState<PlayGameResponse | null>(null);
  const [confirmExchange, setConfirmExchange] = useState(false);
  const [exchangeBusy, setExchangeBusy] = useState(false);

  useEffect(() => {
    if (campaigns.length && !campaigns.some((c) => c.id === selectedId)) {
      setSelectedId(campaigns[0].id);
    }
  }, [campaigns, selectedId]);

  const memberStateRes = useResource<MemberGameStateResponse | null>(
    () =>
      open && isMember && activeCampaign && token
        ? api.getMemberGameState(slug, activeCampaign.id, token)
        : Promise.resolve(null),
    [open, isMember, activeCampaign?.id, slug, token, stateRevision],
  );

  const historyRes = useResource(
    () =>
      open && isMember && activeCampaign && token
        ? api.listMemberHistory(slug, activeCampaign.id, 1, 15, token)
        : Promise.resolve({ items: [], pagination: { page: 1, limit: 15, totalItems: 0, totalPages: 0 } }),
    [open, isMember, activeCampaign?.id, slug, token, stateRevision],
  );

  if (!activeCampaign) return null;

  const primaryColor = activeCampaign.themeConfig?.primaryColor ?? "#E11D48";
  const stagePrizes: StagePrizeItem[] = useMemo(
    () =>
      (activeCampaign.prizes ?? []).map((p) => ({
        id: p.id,
        label: p.label,
        colorHex: p.colorHex,
        imageUrl: p.imageUrl,
        prizeType: p.prizeType,
      })),
    [activeCampaign.prizes],
  );

  const wallet = memberStateRes.data?.wallet;
  const pointsBalance = Number(memberStateRes.data?.pointsBalance ?? 0);

  async function handlePlay() {
    if (!isMember || !token || !activeCampaign || spinning) return;
    setRevealedResult(null);
    setPendingResult(null);
    try {
      const res = await api.playGame(slug, activeCampaign.id, makeKey("play"), token);
      setPendingResult(res);
      setSpinning(true);
    } catch (err) {
      message.error(translateGamificationError(err instanceof Error ? err.message : "INVALID_INPUT"));
    }
  }

  function handleAnimationEnd() {
    setSpinning(false);
    if (pendingResult) {
      setRevealedResult(pendingResult);
      setStateRevision((r) => r + 1);
    }
  }

  async function handleExchangeOneTurn() {
    if (!token || !activeCampaign) return;
    setExchangeBusy(true);
    try {
      const res = await api.exchangeTurns(slug, activeCampaign.id, 1, makeKey("exchange"), token);
      message.success(`Đã đổi thêm ${res.turnsAdded} lượt chơi!`);
      setConfirmExchange(false);
      setStateRevision((r) => r + 1);
    } catch (err) {
      message.error(translateGamificationError(err instanceof Error ? err.message : "INVALID_INPUT"));
    } finally {
      setExchangeBusy(false);
    }
  }

  const Stage =
    activeCampaign.gameType === "SCRATCH_CARD"
      ? ScratchCardStage
      : activeCampaign.gameType === "GIFT_BOX"
        ? GiftBoxStage
        : LuckyWheelStage;

  return (
    <>
      <Modal
        open={open}
        onCancel={onClose}
        footer={null}
        width={760}
        styles={{ body: { paddingTop: 8 } }}
        title={
          <div className="flex flex-wrap items-center justify-between gap-2 pr-7">
            <div className="flex min-w-0 items-center gap-2">
              <Sparkle size={20} className="shrink-0" style={{ color: primaryColor }} />
              <span className="truncate font-bold">{activeCampaign.title}</span>
            </div>
            {campaigns.length > 1 ? (
              <Select
                size="small"
                className="w-full sm:w-[220px]"
                value={activeCampaign.id}
                onChange={(v) => {
                  setSelectedId(v);
                  setRevealedResult(null);
                }}
                options={campaigns.map((c) => ({ value: c.id, label: c.title }))}
              />
            ) : null}
          </div>
        }
      >
        <Tabs
          size="small"
          items={[
            {
              key: "play",
              label: "Chơi ngay",
              children: (
                <div className="space-y-4">
                  {isMember ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <Card size="small">
                        <Statistic
                          title="Lượt còn lại"
                          value={wallet?.availableTurns ?? 0}
                          prefix={<Ticket size={16} className="inline text-rose-500" />}
                        />
                      </Card>
                      <Card size="small">
                        <Statistic
                          title="Điểm của bạn"
                          value={pointsBalance}
                          prefix={<Coins size={16} className="inline text-amber-500" />}
                        />
                      </Card>
                      {activeCampaign.turnPointCost ? (
                        <Card size="small" className="col-span-2 flex items-center justify-center sm:col-span-1">
                          <Button
                            block
                            type="dashed"
                            disabled={pointsBalance < activeCampaign.turnPointCost}
                            onClick={() => setConfirmExchange(true)}
                          >
                            Đổi 1 lượt ({activeCampaign.turnPointCost}đ)
                          </Button>
                        </Card>
                      ) : null}
                    </div>
                  ) : (
                    <Alert
                      type="info"
                      showIcon
                      message="Đăng nhập tài khoản thành viên để nhận lượt miễn phí và lưu phần thưởng."
                      action={
                        <Link to="/login" onClick={onClose}>
                          <Button type="primary" size="small">Đăng nhập</Button>
                        </Link>
                      }
                    />
                  )}

                  <div className="flex flex-col items-center rounded-2xl border border-amber-100 bg-gradient-to-b from-amber-50/70 to-white p-3 sm:p-5">
                    <Stage
                      prizes={stagePrizes}
                      winningPrizeId={pendingResult?.prizeId ?? null}
                      spinning={spinning}
                      disabled={!isMember || (wallet?.availableTurns ?? 0) <= 0}
                      primaryColor={primaryColor}
                      playLabel={
                        !isMember
                          ? "Đăng nhập để chơi"
                          : (wallet?.availableTurns ?? 0) <= 0
                            ? "Hết lượt chơi"
                            : "Chơi ngay (1 lượt)"
                      }
                      onPlay={handlePlay}
                      onAnimationEnd={handleAnimationEnd}
                    />
                  </div>

                  {revealedResult ? (
                    <Card
                      size="small"
                      className={
                        revealedResult.prizeType === "NO_PRIZE"
                          ? "border-stone-200 bg-stone-50"
                          : "border-amber-300 bg-gradient-to-r from-amber-50 via-rose-50 to-amber-50 shadow-sm"
                      }
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={
                              revealedResult.prizeType === "POINTS"
                                ? "/images/gamification/golden-coin-star.jpg"
                                : revealedResult.prizeType === "NO_PRIZE"
                                  ? "/images/gamification/lucky-wheel-badge.jpg"
                                  : "/images/gamification/mystery-gift-box.jpg"
                            }
                            alt=""
                            className="h-12 w-12 rounded-xl border border-amber-200 object-cover shadow-sm"
                          />
                          <div>
                            <div className="flex flex-wrap items-center gap-2 font-bold text-stone-900">
                              <span>
                                {revealedResult.prizeType === "NO_PRIZE"
                                  ? `Kết quả: ${revealedResult.prizeLabel}`
                                  : `Chúc mừng! Bạn trúng ${revealedResult.prizeLabel}`}
                              </span>
                              {revealedResult.wasPityTriggered ? <Tag color="purple">Bảo hiểm Pity</Tag> : null}
                            </div>
                            <div className="text-xs text-stone-600">
                              {revealedResult.prizeType === "POINTS"
                                ? "Điểm thưởng đã được cộng trực tiếp vào ví của bạn."
                                : revealedResult.memberRewardId
                                  ? "Phần thưởng đã được lưu vào Kho quà."
                                  : "Chúc bạn may mắn ở lượt quay tiếp theo!"}
                            </div>
                          </div>
                        </div>
                        {revealedResult.memberRewardId ? (
                          <Link to={`/s/${slug}/rewards`} onClick={onClose}>
                            <Button type="primary" size="small" icon={<Gift size={14} />}>
                              Mở kho quà
                            </Button>
                          </Link>
                        ) : null}
                      </div>
                    </Card>
                  ) : null}
                </div>
              ),
            },
            {
              key: "rules",
              label: "Thể lệ & Quà",
              children: (
                <div className="space-y-4">
                  {activeCampaign.rulesHtml ? (
                    <Card size="small" title="Thể lệ chương trình">
                      <RichTextContent html={activeCampaign.rulesHtml} />
                    </Card>
                  ) : null}
                  <Card size="small" title="Danh sách giải thưởng">
                    <ul className="divide-y divide-stone-100">
                      {(activeCampaign.prizes ?? []).map((p) => (
                        <li key={p.id} className="flex items-center justify-between py-2">
                          <Space>
                            <span
                              className="inline-block h-3.5 w-3.5 rounded-full border border-stone-200"
                              style={{ backgroundColor: p.colorHex }}
                            />
                            <span className="font-medium text-stone-800">{p.label}</span>
                          </Space>
                          <Tag>{p.prizeType}</Tag>
                        </li>
                      ))}
                    </ul>
                  </Card>
                </div>
              ),
            },
            ...(isMember
              ? [
                  {
                    key: "history",
                    label: "Lịch sử",
                    children: historyRes.loading ? (
                      <div className="flex justify-center py-8"><Spin /></div>
                    ) : (historyRes.data?.items ?? []).length === 0 ? (
                      <Empty description="Bạn chưa có lượt chơi nào." image={Empty.PRESENTED_IMAGE_SIMPLE} />
                    ) : (
                      <ul className="divide-y divide-stone-100">
                        {(historyRes.data?.items ?? []).map((item) => (
                          <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                            <div>
                              <div className="flex items-center gap-2 font-medium text-stone-800">
                                <span>{item.prizeLabel}</span>
                                {item.wasPityTriggered ? <Tag color="purple">Pity</Tag> : null}
                              </div>
                              <div className="text-xs text-stone-500">
                                {new Date(item.createdAt).toLocaleString("vi-VN")}
                              </div>
                            </div>
                            <Tag color={item.prizeType === "NO_PRIZE" ? "default" : "success"}>{item.prizeType}</Tag>
                          </li>
                        ))}
                      </ul>
                    ),
                  },
                ]
              : []),
          ]}
        />
      </Modal>

      <Modal
        open={confirmExchange}
        zIndex={1100}
        centered
        title="Đổi điểm lấy lượt chơi?"
        okText="Xác nhận đổi"
        cancelText="Hủy"
        confirmLoading={exchangeBusy}
        cancelButtonProps={{ disabled: exchangeBusy }}
        onOk={handleExchangeOneTurn}
        onCancel={() => {
          if (!exchangeBusy) setConfirmExchange(false);
        }}
      >
        <p className="text-sm text-stone-600">
          Bạn sẽ dùng <strong>{activeCampaign.turnPointCost ?? 0} điểm</strong> tích lũy để đổi thêm{" "}
          <strong>1 lượt chơi</strong> cho &ldquo;{activeCampaign.title}&rdquo;.
        </p>
      </Modal>
    </>
  );
}
