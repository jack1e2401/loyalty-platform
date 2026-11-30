import { Link } from "react-router-dom";
import { CheckCircle, Clock, Gift, Ticket, XCircle } from "@phosphor-icons/react";
import type { MemberVoucherDto, MemberVoucherStatus, VoucherDefinitionDto } from "../../api/commerce-types";
import { Button, BusyLabel, Card, StatusText } from "../../components/ui";
import { money } from "../../lib/utils";

export function VoucherDefinitionCard({
  voucher,
  busy,
  disabled,
  canRedeem,
  onRedeem,
}: {
  voucher: VoucherDefinitionDto;
  busy: boolean;
  disabled: boolean;
  canRedeem: boolean;
  onRedeem: () => void;
}) {
  const isReward = voucher.type === "REWARD";
  const redeemLabel = isReward ? "Đổi quà" : "Đổi voucher";
  const outOfStock = voucher.availableQuantity !== null && voucher.availableQuantity <= 0;
  const valueText =
    !isReward && voucher.discountAmount
      ? `Giảm ${money(Number(voucher.discountAmount))}`
      : voucher.rewardProductName || voucher.rewardDescription || "Quà tặng từ cửa hàng";

  return (
    <Card className="flex flex-col justify-between p-4 sm:p-5">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`grid size-9 shrink-0 place-items-center rounded-xl ${
                isReward ? "bg-[#fff3dd] text-[#97682a]" : "bg-[#edf4e9] text-[#315e3c]"
              }`}
              aria-hidden="true"
            >
              {isReward ? <Gift size={18} weight="duotone" /> : <Ticket size={18} weight="duotone" />}
            </span>
            <h3 className="min-w-0 font-extrabold text-[#20392a] break-words">{voucher.title}</h3>
          </div>
          <StatusText tone={isReward ? "amber" : "green"} className="shrink-0">
            {isReward ? "Quà tặng" : "Ưu đãi"}
          </StatusText>
        </div>

        <p className="mt-3 text-sm font-medium text-[#2c4435] break-words">{valueText}</p>
        {isReward && (
          <p className="mt-1 text-xs text-[#68786c]">
            Đổi điểm để nhận quà; cửa hàng sẽ xác nhận khi trao quà.
          </p>
        )}

        <div className="mt-4 flex items-center justify-between border-t border-dashed border-[#dde6db] pt-3">
          <span className="text-sm font-bold text-[#20392a] tabular-nums">
            {voucher.pointsCost.toLocaleString("vi-VN")} điểm
          </span>
          <span className="text-xs text-[#68786c]">
            {voucher.availableQuantity === null ? "Có sẵn" : `${voucher.availableQuantity} còn lại`}
          </span>
        </div>
      </div>

      <div className="mt-4">
        <Button
          type="button"
          className="w-full"
          disabled={disabled}
          aria-label={`${redeemLabel} “${voucher.title}”`}
          onClick={onRedeem}
        >
          {busy ? <BusyLabel>Đang đổi</BusyLabel> : redeemLabel}
        </Button>
        {outOfStock ? (
          <p className="mt-1.5 text-center text-[11px] text-[#a4473a]">Đã hết hàng</p>
        ) : !canRedeem ? (
          <p className="mt-1.5 text-center text-[11px] text-[#97682a]">Chưa đủ điểm để đổi</p>
        ) : null}
      </div>
    </Card>
  );
}

function voucherStatusTone(status: MemberVoucherStatus): "neutral" | "green" | "amber" | "red" {
  if (status === "FULFILLED" || status === "USED") return "neutral";
  if (status === "CANCELLED") return "red";
  if (status === "PENDING_FULFILLMENT" || status === "RESERVED") return "amber";
  return "green";
}

function voucherStatusLabel(voucher: MemberVoucherDto) {
  if (voucher.status === "PENDING_FULFILLMENT") return "Chờ cửa hàng trao";
  if (voucher.status === "CANCELLED") return "Đã hủy";
  if (voucher.status === "USED") return "Đã sử dụng";
  if (voucher.status === "FULFILLED") return "Đã trao";
  if (voucher.status === "RESERVED") return "Đang giữ cho đơn hàng";
  return "Sẵn sàng dùng";
}

export function OwnedVoucherCard({
  voucher,
  useHref,
}: {
  voucher: MemberVoucherDto;
  useHref?: string;
}) {
  const isAvailable = voucher.status === "AVAILABLE";
  return (
    <Card className="flex flex-col justify-between p-4 sm:p-5">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#edf4e9] text-[#315e3c]"
              aria-hidden="true"
            >
              <Ticket size={18} weight="duotone" />
            </span>
            <h3 className="min-w-0 font-extrabold text-[#20392a] break-words">{voucher.title}</h3>
          </div>
          <StatusText tone={voucherStatusTone(voucher.status)} className="shrink-0">
            {voucherStatusLabel(voucher)}
          </StatusText>
        </div>

        <p className="mt-3 text-sm font-medium text-[#2c4435] break-words">
          {voucher.type === "DISCOUNT" && voucher.discountAmount
            ? `Giảm ${money(Number(voucher.discountAmount))}`
            : voucher.rewardDescription}
        </p>

        <div className="mt-4 space-y-1 border-t border-dashed border-[#dde6db] pt-3 text-xs text-[#68786c]">
          <p>Đổi ngày {new Date(voucher.redeemedAt).toLocaleDateString("vi-VN")}</p>
          {voucher.usedAt && (
            <p>Đã sử dụng: {new Date(voucher.usedAt).toLocaleDateString("vi-VN")}</p>
          )}
        </div>
      </div>

      {isAvailable && useHref && (
        <div className="mt-4">
          <Button asChild variant="outline" size="sm" className="w-full">
            <Link to={useHref}>Dùng khi mua hàng</Link>
          </Button>
        </div>
      )}
    </Card>
  );
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return null;
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
}

export function RewardHistoryCard({ reward }: { reward: MemberVoucherDto }) {
  const isPending = reward.status === "PENDING_FULFILLMENT";
  const isFulfilled = reward.status === "FULFILLED";
  const isCancelled = reward.status === "CANCELLED";

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`grid size-9 shrink-0 place-items-center rounded-xl ${
              isCancelled
                ? "bg-[#fee2e2] text-[#a4473a]"
                : isFulfilled
                  ? "bg-[#edf4e9] text-[#357044]"
                  : "bg-[#fff3dd] text-[#97682a]"
            }`}
            aria-hidden="true"
          >
            {isCancelled ? (
              <XCircle size={18} weight="duotone" />
            ) : isFulfilled ? (
              <CheckCircle size={18} weight="duotone" />
            ) : (
              <Clock size={18} weight="duotone" />
            )}
          </span>
          <div className="min-w-0">
            <h3 className="font-extrabold text-[#20392a] break-words">{reward.title}</h3>
            <p className="text-xs text-[#68786c] tabular-nums">
              Đã đổi {reward.pointsCost.toLocaleString("vi-VN")} điểm
            </p>
          </div>
        </div>
        <StatusText tone={voucherStatusTone(reward.status)} className="shrink-0">
          {voucherStatusLabel(reward)}
        </StatusText>
      </div>

      {reward.rewardDescription && (
        <p className="mt-3 text-sm text-[#42584a] break-words">{reward.rewardDescription}</p>
      )}

      <div className="mt-4 space-y-1.5 rounded-xl bg-[#f7faf6] p-3 text-xs text-[#516357]">
        <p>Thời gian đổi: {formatDateTime(reward.redeemedAt)}</p>
        {isPending && (
          <p className="font-medium text-[#97682a]">
            Đang chờ cửa hàng xác nhận và trao quà. Vui lòng xuất trình tại quầy hoặc theo dõi cập nhật tại đây.
          </p>
        )}
        {isFulfilled && reward.fulfilledAt && (
          <p className="font-medium text-[#357044]">
            Đã trao quà lúc {formatDateTime(reward.fulfilledAt)}
          </p>
        )}
        {reward.note && (
          <p className="break-words">
            <span className="font-semibold">Ghi chú cửa hàng:</span> {reward.note}
          </p>
        )}
        {isCancelled && (
          <>
            {reward.cancelledAt && (
              <p className="font-medium text-[#a4473a]">
                Đã hủy lúc {formatDateTime(reward.cancelledAt)} — Điểm đã được hoàn lại vào ví.
              </p>
            )}
            {reward.cancellationReason && (
              <p className="break-words text-[#a4473a]">
                <span className="font-semibold">Lý do:</span> {reward.cancellationReason}
              </p>
            )}
          </>
        )}
      </div>
    </Card>
  );
}
