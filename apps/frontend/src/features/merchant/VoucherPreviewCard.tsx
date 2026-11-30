import { Gift, Ticket } from "@phosphor-icons/react";
import { money } from "../../lib/utils";

type VoucherPreviewProps = {
  type: "DISCOUNT" | "REWARD";
  title: string;
  pointsCost: number;
  discountAmount?: string;
  rewardName?: string;
  availableQuantity?: number | null;
};

export function VoucherPreviewCard({
  type,
  title,
  pointsCost,
  discountAmount,
  rewardName,
  availableQuantity,
}: VoucherPreviewProps) {
  const isReward = type === "REWARD";
  const displayTitle = title.trim() || (isReward ? "Tên quà tặng" : "Tên voucher giảm giá");
  const parsedDiscount = Number(discountAmount);
  const valueText = !isReward
    ? Number.isFinite(parsedDiscount) && parsedDiscount > 0
      ? `Giảm ${money(parsedDiscount)}`
      : "Nhập số tiền giảm (VND)"
    : rewardName?.trim() || "Chọn sản phẩm đổi thưởng";

  return (
    <div className="rounded-2xl border border-[#dbe3d9] bg-[#f8fbf7] p-4">
      <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#68786c]">
        Xem trước trên app Member
      </p>
      <div className="rounded-2xl border border-[#e3e9e1] bg-white p-4 shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              className={`grid size-9 shrink-0 place-items-center rounded-xl ${
                isReward ? "bg-[#fff3dd] text-[#97682a]" : "bg-[#edf4e9] text-[#315e3c]"
              }`}
              aria-hidden="true"
            >
              {isReward ? <Gift size={18} weight="duotone" /> : <Ticket size={18} weight="duotone" />}
            </span>
            <span className="min-w-0 font-bold text-[#20392a] break-words">{displayTitle}</span>
          </div>
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              isReward ? "bg-[#fff3dd] text-[#97682a]" : "bg-[#edf4e9] text-[#315e3c]"
            }`}
          >
            {isReward ? "Quà tặng" : "Ưu đãi"}
          </span>
        </div>
        <p className="mt-3 text-sm font-medium text-[#2c4435] break-words">{valueText}</p>
        {isReward && (
          <p className="mt-1 text-xs text-[#68786c]">
            Đổi điểm để nhận quà; cửa hàng sẽ xác nhận khi trao quà.
          </p>
        )}
        <div className="mt-4 flex items-center justify-between border-t border-dashed border-[#dde6db] pt-3 text-xs">
          <span className="font-bold text-[#20392a] tabular-nums">
            {(pointsCost > 0 ? pointsCost : 0).toLocaleString("vi-VN")} điểm
          </span>
          <span className="text-[#68786c]">
            {availableQuantity === null || availableQuantity === undefined
              ? "Có sẵn"
              : `${availableQuantity} còn lại`}
          </span>
        </div>
        <div className="mt-3 rounded-full bg-[#335e3d] py-2 text-center text-xs font-bold text-white">
          {isReward ? "Đổi quà" : "Đổi voucher"}
        </div>
      </div>
      <p className="mt-3 text-xs text-[#516357]">
        {isReward
          ? "Hiển thị tại mục Đổi quà. Khách đổi xong sẽ vào hàng đợi chờ cửa hàng xác nhận trao."
          : "Hiển thị tại mục Ưu đãi. Khách có thể áp dụng trực tiếp khi thanh toán đơn hàng."}
      </p>
    </div>
  );
}
