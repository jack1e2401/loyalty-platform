import { useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuthSession } from "../../api/auth-session";
import { translateApiError } from "../../api/commerce-http";
import type { MemberVoucherStatus, VoucherDefinitionDto } from "../../api/commerce-types";
import { useResource } from "../../api/useResource";
import { Button, EmptyState, ErrorState, LoadingState, PageHeader } from "../../components/ui";
import { ConfirmActionDialog } from "../../components/ui/ConfirmActionDialog";
import { commerce, useMerchantContext } from "./member-context";
import { MobileCardSlideshow } from "./MobileCardSlideshow";
import { RewardHistoryCard, VoucherDefinitionCard } from "./VoucherCards";

type RewardPageTab = "catalog" | "history";
type RewardHistoryFilter = "ALL" | "PENDING_FULFILLMENT" | "FULFILLED" | "CANCELLED";

function createIdempotencyKey() {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function MemberRewards({ defaultTab = "catalog" }: { defaultTab?: RewardPageTab } = {}) {
  const { merchantId, basePath } = useMerchantContext();
  const { accessToken, user } = useAuthSession();
  const location = useLocation();
  const navigate = useNavigate();
  const isMember = user?.role === "MEMBER" && Boolean(accessToken);

  const [activeTab, setActiveTab] = useState<RewardPageTab>(defaultTab);
  const [statusFilter, setStatusFilter] = useState<RewardHistoryFilter>("ALL");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [pendingRedeem, setPendingRedeem] = useState<VoucherDefinitionDto | null>(null);
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const idempotencyKeysRef = useRef<Record<number, string>>({});

  const catalog = useResource(
    () =>
      commerce
        .listPublicVoucherDefinitions(merchantId)
        .then((response) => response.definitions.filter((item) => item.type === "REWARD")),
    [merchantId],
  );
  const ownedRewards = useResource(
    () =>
      isMember && accessToken
        ? commerce
            .listMemberVouchers(merchantId, accessToken)
            .then((response) => response.vouchers.filter((item) => item.type === "REWARD"))
        : Promise.resolve([]),
    [merchantId, isMember, accessToken],
  );
  const wallet = useResource(
    () =>
      isMember && accessToken
        ? commerce.getMemberWallet(merchantId, accessToken).then((response) => response.wallet)
        : Promise.resolve(null),
    [merchantId, isMember, accessToken],
  );

  const historyItems = ownedRewards.data ?? [];
  const counts = useMemo(() => {
    const map: Record<RewardHistoryFilter, number> = {
      ALL: historyItems.length,
      PENDING_FULFILLMENT: 0,
      FULFILLED: 0,
      CANCELLED: 0,
    };
    for (const item of historyItems) {
      if (item.status === "PENDING_FULFILLMENT") map.PENDING_FULFILLMENT += 1;
      else if (item.status === "FULFILLED") map.FULFILLED += 1;
      else if (item.status === "CANCELLED") map.CANCELLED += 1;
    }
    return map;
  }, [historyItems]);

  const filteredHistory = useMemo(() => {
    if (statusFilter === "ALL") return historyItems;
    return historyItems.filter((item) => item.status === (statusFilter as MemberVoucherStatus));
  }, [historyItems, statusFilter]);

  function requestRedeem(definition: VoucherDefinitionDto) {
    if (!isMember || !accessToken) {
      navigate(`/login?returnTo=${encodeURIComponent(`${location.pathname}${location.search}`)}`);
      return;
    }
    if (busyId !== null) return;
    setActionError("");
    setNotice("");
    setPendingRedeem(definition);
  }

  async function confirmRedeem() {
    if (!pendingRedeem || !accessToken || busyId !== null) return;
    const definition = pendingRedeem;
    setBusyId(definition.id);
    setActionError("");
    setNotice("");

    const key = idempotencyKeysRef.current[definition.id] || createIdempotencyKey();
    idempotencyKeysRef.current[definition.id] = key;

    try {
      const response = await commerce.redeemVoucher(definition.id, accessToken, key);
      delete idempotencyKeysRef.current[definition.id];
      ownedRewards.setData((current) => [response.voucher, ...(current ?? [])]);
      wallet.setData((current) =>
        current
          ? {
              ...current,
              availablePoints: response.wallet.availablePoints,
              lifetimeEarnedPoints: response.wallet.lifetimeEarnedPoints,
            }
          : current,
      );
      wallet.reload();
      catalog.reload();
      setPendingRedeem(null);
      setNotice(
        `Đã đổi quà “${response.voucher.title}”. Quà đang chờ cửa hàng xác nhận trao. Số dư còn: ${response.wallet.availablePoints.toLocaleString("vi-VN")} điểm.`,
      );
    } catch (reason) {
      setPendingRedeem(null);
      setActionError(reason instanceof Error ? translateApiError(reason.message) : "Không thể đổi quà");
    } finally {
      setBusyId(null);
    }
  }

  if (catalog.loading || (isMember && (ownedRewards.loading || wallet.loading))) {
    return <LoadingState cards={2} />;
  }
  if (catalog.error || (isMember && (ownedRewards.error || wallet.error))) {
    return (
      <ErrorState
        message={catalog.error ?? ownedRewards.error ?? wallet.error ?? "Không tải được danh sách quà tặng"}
        retry={() => {
          catalog.reload();
          ownedRewards.reload();
          wallet.reload();
        }}
      />
    );
  }

  const filterOptions: Array<{ key: RewardHistoryFilter; label: string }> = [
    { key: "ALL", label: `Tất cả (${counts.ALL})` },
    { key: "PENDING_FULFILLMENT", label: `Chờ nhận (${counts.PENDING_FULFILLMENT})` },
    { key: "FULFILLED", label: `Đã nhận (${counts.FULFILLED})` },
    { key: "CANCELLED", label: `Đã hủy (${counts.CANCELLED})` },
  ];

  return (
    <>
      <PageHeader title="Đổi quà" />

      {isMember && (
        <div role="tablist" aria-label="Chế độ xem đổi quà" className="mb-5 flex flex-wrap gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "catalog"}
            onClick={() => setActiveTab("catalog")}
            className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === "catalog"
                ? "bg-[#315e3c] text-white"
                : "border border-[#dbe3d9] bg-white text-[#42584a] hover:bg-[#edf4e9]"
            }`}
          >
            Quà có thể đổi ({catalog.data?.length ?? 0})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "history"}
            onClick={() => setActiveTab("history")}
            className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
              activeTab === "history"
                ? "bg-[#315e3c] text-white"
                : "border border-[#dbe3d9] bg-white text-[#42584a] hover:bg-[#edf4e9]"
            }`}
          >
            Lịch sử đổi quà{counts.PENDING_FULFILLMENT > 0 ? ` (${counts.PENDING_FULFILLMENT} chờ nhận)` : ` (${counts.ALL})`}
          </button>
        </div>
      )}

      {actionError && (
        <div role="alert" className="mb-4 rounded-xl bg-[#fee2e2] p-3 text-sm text-[#a4473a]">
          <p className="break-words">{actionError}</p>
        </div>
      )}
      {notice && (
        <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#e8f1e2] p-3 text-sm text-[#357044]">
          <p className="break-words">{notice}</p>
          <button
            type="button"
            onClick={() => setActiveTab("history")}
            className="font-semibold underline underline-offset-2"
          >
            Xem lịch sử đổi quà
          </button>
        </div>
      )}

      {activeTab === "catalog" || !isMember ? (
        <>
          {isMember && wallet.data && (
            <p className="mb-5 text-sm font-semibold break-words">
              Điểm khả dụng tại cửa hàng này:{" "}
              <span className="tabular-nums">{wallet.data.availablePoints.toLocaleString("vi-VN")}</span>
            </p>
          )}

          {!catalog.data?.length ? (
            <EmptyState
              title="Chưa có quà tặng"
              description="Cửa hàng chưa mở đổi quà tặng nào vào lúc này."
              action={
                <Button asChild variant="outline">
                  <Link to={`${basePath}/vouchers`}>Xem ưu đãi giảm giá</Link>
                </Button>
              }
            />
          ) : (
            <MobileCardSlideshow
              items={catalog.data}
              getKey={(item) => item.id}
              label="Danh sách quà tặng có thể đổi"
              renderItem={(reward) => {
                const outOfStock = reward.availableQuantity !== null && reward.availableQuantity <= 0;
                const canRedeem = Boolean(
                  wallet.data && wallet.data.availablePoints >= reward.pointsCost && !outOfStock,
                );
                return (
                  <VoucherDefinitionCard
                    voucher={reward}
                    busy={busyId === reward.id}
                    disabled={busyId !== null || (isMember && !canRedeem)}
                    canRedeem={isMember ? canRedeem : true}
                    onRedeem={() => requestRedeem(reward)}
                  />
                );
              }}
            />
          )}
        </>
      ) : (
        <>
          <div role="tablist" aria-label="Lọc trạng thái quà tặng" className="mb-5 flex flex-wrap gap-2">
            {filterOptions.map((opt) => {
              const active = statusFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(opt.key)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? "bg-[#315e3c] text-white"
                      : "border border-[#dbe3d9] bg-white text-[#42584a] hover:bg-[#edf4e9]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {!filteredHistory.length ? (
            <EmptyState
              title={statusFilter === "ALL" ? "Bạn chưa đổi quà nào" : "Không có quà ở trạng thái này"}
              description="Các phần quà bạn đổi bằng điểm và tiến trình cửa hàng trao quà sẽ hiển thị tại đây."
              action={
                <Button type="button" variant="outline" onClick={() => setActiveTab("catalog")}>
                  Khám phá quà tặng
                </Button>
              }
            />
          ) : (
            <MobileCardSlideshow
              items={filteredHistory}
              getKey={(item) => item.id}
              label="Lịch sử đổi quà của bạn"
              renderItem={(reward) => <RewardHistoryCard reward={reward} />}
            />
          )}
        </>
      )}

      <ConfirmActionDialog
        open={pendingRedeem !== null}
        onOpenChange={(open) => {
          if (!open && busyId === null) setPendingRedeem(null);
        }}
        title="Xác nhận đổi quà?"
        description={
          pendingRedeem
            ? `Bạn sẽ dùng ${pendingRedeem.pointsCost.toLocaleString("vi-VN")} điểm để đổi quà “${pendingRedeem.title}”. Sau khi đổi, yêu cầu sẽ chuyển sang trạng thái chờ cửa hàng trao quà.`
            : ""
        }
        confirmLabel="Xác nhận đổi quà"
        busy={busyId !== null}
        onConfirm={() => void confirmRedeem()}
      />
    </>
  );
}

export function MemberRewardHistory() {
  return <MemberRewards defaultTab="history" />;
}
