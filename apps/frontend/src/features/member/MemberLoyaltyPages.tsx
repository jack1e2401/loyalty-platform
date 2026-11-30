import { useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Gift } from "@phosphor-icons/react";
import { useAuthSession } from "../../api/auth-session";
import { translateApiError } from "../../api/commerce-http";
import type { VoucherDefinitionDto } from "../../api/commerce-types";
import { useResource } from "../../api/useResource";
import { Button, EmptyState, ErrorState, LoadingState, PageHeader } from "../../components/ui";
import { ConfirmActionDialog } from "../../components/ui/ConfirmActionDialog";
import { MemberMascot } from "./MemberMascot";
import { MemberLoyaltyPolicyDialog } from "./MemberLoyaltyPolicyDialog";
import { LoyaltyWalletContent } from "./LoyaltyWalletContent";
import { commerce, useMerchantContext } from "./member-context";
import { MobileCardSlideshow } from "./MobileCardSlideshow";
import { OwnedVoucherCard, VoucherDefinitionCard } from "./VoucherCards";

type OwnedDiscountFilter = "ALL" | "AVAILABLE" | "OTHER";

function createIdempotencyKey() {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function MemberWallet() {
  const { merchantId, basePath } = useMerchantContext();
  const { accessToken } = useAuthSession();
  const resource = useResource(
    () => commerce.getMemberWallet(merchantId, accessToken!).then((response) => response.wallet),
    [merchantId, accessToken],
  );
  const wallet = resource.data;
  return (
    <>
      <PageHeader
        title="Điểm thưởng"
        action={
          !resource.loading &&
          !resource.error &&
          wallet?.policy && <MemberLoyaltyPolicyDialog policy={wallet.policy} />
        }
      />
      {resource.loading ? (
        <LoadingState cards={2} />
      ) : resource.error ? (
        <ErrorState message={resource.error} retry={resource.reload} />
      ) : wallet ? (
        <LoyaltyWalletContent
          wallet={wallet}
          tierArtwork={<MemberMascot mood="hello" />}
          orderLink={(id) => `${basePath}/orders/${id}`}
          voucherLink={`${basePath}/vouchers`}
          emptyAction={
            <Button asChild variant="outline">
              <Link to={basePath}>Khám phá gian hàng</Link>
            </Button>
          }
        />
      ) : null}
    </>
  );
}

export function MemberVouchers() {
  const { merchantId, basePath } = useMerchantContext();
  const { accessToken, user } = useAuthSession();
  const location = useLocation();
  const navigate = useNavigate();
  const isMember = user?.role === "MEMBER" && Boolean(accessToken);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [pendingRedeem, setPendingRedeem] = useState<VoucherDefinitionDto | null>(null);
  const [ownedFilter, setOwnedFilter] = useState<OwnedDiscountFilter>("ALL");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const idempotencyKeysRef = useRef<Record<number, string>>({});

  const catalog = useResource(
    () =>
      commerce
        .listPublicVoucherDefinitions(merchantId)
        .then((response) => response.definitions.filter((item) => item.type === "DISCOUNT")),
    [merchantId],
  );
  const owned = useResource(
    () =>
      isMember && accessToken
        ? commerce
            .listMemberVouchers(merchantId, accessToken)
            .then((response) => response.vouchers.filter((item) => item.type === "DISCOUNT"))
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

  const filteredOwned = useMemo(() => {
    const list = owned.data ?? [];
    if (ownedFilter === "AVAILABLE") return list.filter((v) => v.status === "AVAILABLE");
    if (ownedFilter === "OTHER") return list.filter((v) => v.status !== "AVAILABLE");
    return list;
  }, [owned.data, ownedFilter]);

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
      owned.setData((current) => [response.voucher, ...(current ?? [])]);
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
        `Đã đổi “${response.voucher.title}”. Số dư điểm mới: ${response.wallet.availablePoints.toLocaleString("vi-VN")} điểm.`,
      );
    } catch (reason) {
      setPendingRedeem(null);
      setActionError(reason instanceof Error ? translateApiError(reason.message) : "Không thể đổi voucher");
    } finally {
      setBusyId(null);
    }
  }

  if (catalog.loading || (isMember && (owned.loading || wallet.loading))) return <LoadingState cards={2} />;
  if (catalog.error || (isMember && (owned.error || wallet.error))) {
    return (
      <ErrorState
        message={catalog.error ?? owned.error ?? wallet.error ?? "Không tải được voucher"}
        retry={() => {
          catalog.reload();
          owned.reload();
          wallet.reload();
        }}
      />
    );
  }

  return (
    <>
      <PageHeader
        title="Voucher & Ưu đãi"
        action={
          <Button asChild variant="outline" size="sm">
            <Link to={`${basePath}/rewards`}>
              <Gift size={15} aria-hidden="true" /> Đổi quà tặng
            </Link>
          </Button>
        }
      />
      {actionError && (
        <div role="alert" className="mb-4 rounded-xl bg-[#fee2e2] p-3 text-sm text-[#a4473a]">
          <p className="break-words">{actionError}</p>
        </div>
      )}
      {notice && (
        <div role="status" className="mb-4 rounded-xl bg-[#e8f1e2] p-3 text-sm text-[#357044]">
          <p className="break-words">{notice}</p>
        </div>
      )}
      {isMember && wallet.data && (
        <p className="mb-5 text-sm font-semibold break-words">
          Điểm khả dụng tại cửa hàng này:{" "}
          <span className="tabular-nums">{wallet.data.availablePoints.toLocaleString("vi-VN")}</span>
        </p>
      )}
      <section id="store-vouchers" className="mb-8">
        <h2 className="mb-3 text-lg font-extrabold">Ưu đãi có thể đổi</h2>
        {!catalog.data?.length ? (
          <EmptyState
            title="Chưa có ưu đãi"
            description="Cửa hàng chưa đăng voucher giảm giá đang hoạt động."
            action={
              <Button asChild variant="outline">
                <Link to={basePath}>Xem gian hàng</Link>
              </Button>
            }
          />
        ) : (
          <MobileCardSlideshow
            items={catalog.data}
            getKey={(voucher) => voucher.id}
            label="Ưu đãi có thể đổi"
            renderItem={(voucher) => {
              const outOfStock = voucher.availableQuantity !== null && voucher.availableQuantity <= 0;
              const canRedeem = Boolean(
                wallet.data && wallet.data.availablePoints >= voucher.pointsCost && !outOfStock,
              );
              return (
                <VoucherDefinitionCard
                  voucher={voucher}
                  busy={busyId === voucher.id}
                  disabled={busyId !== null || (isMember && !canRedeem)}
                  canRedeem={isMember ? canRedeem : true}
                  onRedeem={() => requestRedeem(voucher)}
                />
              );
            }}
          />
        )}
      </section>
      {isMember && (
        <section>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold">Ví voucher của bạn</h2>
            {Boolean(owned.data?.length) && (
              <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Lọc voucher của bạn">
                {(
                  [
                    { key: "ALL", label: "Tất cả" },
                    { key: "AVAILABLE", label: "Sẵn sàng dùng" },
                    { key: "OTHER", label: "Đã dùng / Khác" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={ownedFilter === tab.key}
                    onClick={() => setOwnedFilter(tab.key)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                      ownedFilter === tab.key
                        ? "bg-[#315e3c] text-white"
                        : "border border-[#dbe3d9] bg-white text-[#42584a] hover:bg-[#edf4e9]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          {!filteredOwned.length ? (
            <EmptyState
              title={owned.data?.length ? "Không có voucher ở mục này" : "Bạn chưa có voucher"}
              description="Voucher giảm giá đã đổi tại cửa hàng này sẽ xuất hiện ở đây."
              action={
                catalog.data?.length ? (
                  <Button asChild variant="outline">
                    <a href="#store-vouchers">Xem ưu đãi có thể đổi</a>
                  </Button>
                ) : (
                  <Button asChild variant="outline">
                    <Link to={basePath}>Xem gian hàng</Link>
                  </Button>
                )
              }
            />
          ) : (
            <MobileCardSlideshow
              items={filteredOwned}
              getKey={(voucher) => voucher.id}
              label="Ví voucher của bạn"
              renderItem={(voucher) => (
                <OwnedVoucherCard
                  voucher={voucher}
                  useHref={`${basePath}/products`}
                />
              )}
            />
          )}
        </section>
      )}
      <ConfirmActionDialog
        open={pendingRedeem !== null}
        onOpenChange={(open) => {
          if (!open && busyId === null) setPendingRedeem(null);
        }}
        title="Xác nhận đổi voucher?"
        description={
          pendingRedeem
            ? `Bạn sẽ dùng ${pendingRedeem.pointsCost.toLocaleString("vi-VN")} điểm để đổi voucher “${pendingRedeem.title}”.`
            : ""
        }
        confirmLabel="Xác nhận đổi"
        busy={busyId !== null}
        onConfirm={() => void confirmRedeem()}
      />
    </>
  );
}
