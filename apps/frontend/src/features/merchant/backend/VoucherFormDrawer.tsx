import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Alert, Button, Input, InputNumber, Segmented, Select, Typography } from "antd";
import type { VoucherDefinitionDto, VoucherDefinitionInput, VoucherDefinitionPatch } from "../../../api/commerce-types";
import { useResource } from "../../../api/useResource";
import { ConfirmActionDialog } from "../../../components/ui/ConfirmActionDialog";
import { CmsFormDrawer } from "../cms";
import { api, message } from "../merchant-page-support";
import { VoucherPreviewCard } from "../VoucherPreviewCard";

export type VoucherDrawerMode =
  | { kind: "create"; seed?: VoucherDefinitionDto | null }
  | { kind: "edit"; definition: VoucherDefinitionDto }
  | null;

type Props = {
  mode: VoucherDrawerMode;
  token: string;
  onClose(): void;
  onSaved(definition: VoucherDefinitionDto, action: "create" | "edit"): void;
};

export function VoucherFormDrawer({ mode, token, onClose, onSaved }: Props) {
  const isEdit = mode?.kind === "edit";
  const seed = mode?.kind === "edit" ? mode.definition : mode?.kind === "create" ? mode.seed ?? null : null;

  const [type, setType] = useState<"DISCOUNT" | "REWARD">("DISCOUNT");
  const [title, setTitle] = useState("");
  const [pointsCost, setPointsCost] = useState<number>(100);
  const [discountAmount, setDiscountAmount] = useState<string>("");
  const [initialQuantity, setInitialQuantity] = useState<number>(0);
  const [rewardProductId, setRewardProductId] = useState<string>("");
  const [rewardDescription, setRewardDescription] = useState<string>("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!mode) return;
    setError("");
    setConfirming(false);
    if (seed) {
      setType(seed.type);
      setTitle(mode.kind === "create" ? `${seed.title} (bản sao)` : seed.title);
      setPointsCost(seed.pointsCost);
      setDiscountAmount(seed.discountAmount ?? "");
      setInitialQuantity(0);
      setRewardProductId(seed.rewardProductId ? String(seed.rewardProductId) : "");
      setRewardDescription(seed.rewardDescription ?? "");
    } else {
      setType("DISCOUNT");
      setTitle("");
      setPointsCost(100);
      setDiscountAmount("");
      setInitialQuantity(0);
      setRewardProductId("");
      setRewardDescription("");
    }
  }, [mode, seed]);

  const isReward = type === "REWARD";
  const isLegacyRewardEdit = isEdit && isReward && seed?.rewardProductId === null;
  const rewardProducts = useResource(
    () =>
      mode && isReward && !isEdit
        ? api
            .listOwnProducts(token, { kind: "REWARD", status: "ACTIVE", limit: 100 })
            .then(({ items }) => items.filter((p) => p.kind === "REWARD" && p.status === "ACTIVE"))
        : Promise.resolve([]),
    [token, Boolean(mode), isReward, isEdit],
  );
  const selectedReward = rewardProducts.data?.find((p) => String(p.id) === rewardProductId);

  function validateForm(): string | null {
    if (!title.trim()) return "Vui lòng nhập tên voucher.";
    if (!Number.isInteger(pointsCost) || pointsCost < 1) return "Điểm cần đổi phải là số nguyên dương.";
    if (!isReward) {
      if (!/^[1-9][0-9]{0,14}$/.test(discountAmount.trim())) {
        return "Số tiền giảm (VND) phải lớn hơn 0.";
      }
      if (!isEdit && (!Number.isInteger(initialQuantity) || initialQuantity < 0)) {
        return "Số lượt phát hành ban đầu không hợp lệ.";
      }
    } else if (!isEdit && !selectedReward) {
      return "Vui lòng chọn sản phẩm đổi thưởng.";
    } else if (isLegacyRewardEdit && !rewardDescription.trim()) {
      return "Vui lòng nhập mô tả quà tặng.";
    }
    return null;
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError("");
    setConfirming(true);
  }

  async function submitConfirmed() {
    if (!mode || busy) return;
    setBusy(true);
    setError("");
    try {
      if (mode.kind === "edit") {
        const patch: VoucherDefinitionPatch = {
          title: title.trim(),
          pointsCost,
          ...(type === "DISCOUNT" ? { discountAmount: discountAmount.trim() } : {}),
          ...(isLegacyRewardEdit ? { rewardDescription: rewardDescription.trim() } : {}),
        };
        const result = await api.updateVoucherDefinition(mode.definition.id, patch, token);
        setConfirming(false);
        onSaved(result.definition, "edit");
      } else {
        const input: VoucherDefinitionInput = isReward
          ? {
              type: "REWARD",
              title: title.trim(),
              pointsCost,
              discountAmount: null,
              rewardProductId: Number(rewardProductId),
            }
          : {
              type: "DISCOUNT",
              title: title.trim(),
              pointsCost,
              discountAmount: discountAmount.trim(),
              initialQuantity,
              rewardDescription: null,
            };
        const result = await api.createVoucherDefinition(input, token);
        setConfirming(false);
        onSaved(result.definition, "create");
      }
    } catch (reason) {
      const failure = message(reason);
      setConfirming(false);
      if (failure === "REWARD_PRODUCT_NOT_FOUND") {
        setError("Sản phẩm đổi thưởng không còn khả dụng. Hãy chọn sản phẩm khác.");
        setRewardProductId("");
        rewardProducts.reload();
      } else {
        setError(failure);
      }
    } finally {
      setBusy(false);
    }
  }

  const drawerTitle =
    mode?.kind === "edit"
      ? `Chỉnh sửa: ${mode.definition.title}`
      : mode?.kind === "create" && mode.seed
        ? "Nhân bản voucher"
        : "Tạo voucher mới";

  return (
    <>
      <CmsFormDrawer
        open={mode !== null}
        title={drawerTitle}
        width={780}
        onClose={() => {
          if (!busy && !confirming) onClose();
        }}
        footer={
          <div className="flex justify-end gap-2">
            <Button onClick={onClose} disabled={busy}>
              Hủy
            </Button>
            <Button type="primary" htmlType="submit" form="voucher-drawer-form" loading={busy}>
              {isEdit ? "Lưu thay đổi" : "Tạo voucher"}
            </Button>
          </div>
        }
      >
        <div className="grid gap-6 md:grid-cols-[1.2fr_0.95fr]">
          <form id="voucher-drawer-form" className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <Typography.Text strong className="mb-1.5 block text-xs text-[#42584a]">
                Loại chương trình
              </Typography.Text>
              <Segmented
                block
                disabled={isEdit || busy}
                value={type}
                onChange={(val) => setType(val as "DISCOUNT" | "REWARD")}
                options={[
                  { label: "Ưu đãi giảm giá", value: "DISCOUNT" },
                  { label: "Quà tặng hiện vật", value: "REWARD" },
                ]}
              />
            </div>

            <div>
              <label htmlFor="voucher-title" className="mb-1.5 block text-xs font-semibold text-[#42584a]">
                Tên voucher
              </label>
              <Input
                id="voucher-title"
                required
                maxLength={191}
                disabled={busy}
                placeholder={isReward ? "Ví dụ: Ly giữ nhiệt IncomSG" : "Ví dụ: Giảm 20.000đ đơn từ 0đ"}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="voucher-points" className="mb-1.5 block text-xs font-semibold text-[#42584a]">
                Điểm cần đổi
              </label>
              <InputNumber
                id="voucher-points"
                className="w-full"
                min={1}
                max={2147483647}
                precision={0}
                disabled={busy}
                value={pointsCost}
                formatter={(v) => (v ? `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ".") : "")}
                parser={(v) => Number((v ?? "").replace(/\./g, ""))}
                onChange={(v) => setPointsCost(typeof v === "number" ? v : 1)}
              />
            </div>

            {!isReward ? (
              <>
                <div>
                  <label htmlFor="voucher-discount" className="mb-1.5 block text-xs font-semibold text-[#42584a]">
                    Số tiền giảm (VND)
                  </label>
                  <InputNumber
                    id="voucher-discount"
                    className="w-full"
                    min={1}
                    max={999999999999999}
                    precision={0}
                    disabled={busy}
                    value={discountAmount ? Number(discountAmount) : null}
                    formatter={(v) => (v ? `${v}`.replace(/\B(?=(\d{3})+(?!\d))/g, ".") : "")}
                    parser={(v) => Number((v ?? "").replace(/\./g, ""))}
                    onChange={(v) => setDiscountAmount(typeof v === "number" && v > 0 ? String(v) : "")}
                    placeholder="Ví dụ: 20.000"
                  />
                </div>
                {!isEdit && (
                  <div>
                    <label htmlFor="voucher-qty" className="mb-1.5 block text-xs font-semibold text-[#42584a]">
                      Số lượt phát hành ban đầu
                    </label>
                    <InputNumber
                      id="voucher-qty"
                      className="w-full"
                      min={0}
                      max={2147483647}
                      precision={0}
                      disabled={busy}
                      value={initialQuantity}
                      onChange={(v) => setInitialQuantity(typeof v === "number" ? v : 0)}
                    />
                  </div>
                )}
              </>
            ) : !isEdit ? (
              <div>
                <label htmlFor="voucher-reward-product" className="mb-1.5 block text-xs font-semibold text-[#42584a]">
                  Sản phẩm đổi thưởng
                </label>
                <Select
                  id="voucher-reward-product"
                  className="w-full"
                  disabled={busy || rewardProducts.loading}
                  placeholder={rewardProducts.loading ? "Đang tải sản phẩm quà..." : "Chọn sản phẩm quà tặng"}
                  value={rewardProductId || undefined}
                  onChange={(val) => setRewardProductId(val)}
                  options={(rewardProducts.data ?? []).map((product) => ({
                    value: String(product.id),
                    label: `${product.name} (${product.inventory.availableQuantity} trong kho)`,
                  }))}
                  notFoundContent={
                    <div className="p-2 text-xs text-[#68786c]">
                      Chưa có sản phẩm loại Quà tặng đang mở bán.{" "}
                      <Link to="/merchant/products" className="font-semibold text-[#315e3c] underline">
                        Tạo sản phẩm quà
                      </Link>
                    </div>
                  }
                />
              </div>
            ) : isLegacyRewardEdit ? (
              <div>
                <label htmlFor="voucher-reward-desc" className="mb-1.5 block text-xs font-semibold text-[#42584a]">
                  Mô tả quà tặng
                </label>
                <Input.TextArea
                  id="voucher-reward-desc"
                  rows={3}
                  maxLength={1000}
                  disabled={busy}
                  value={rewardDescription}
                  onChange={(e) => setRewardDescription(e.target.value)}
                />
              </div>
            ) : (
              <Alert
                type="info"
                showIcon
                title={`Liên kết sản phẩm kho: ${seed?.rewardProductName ?? `#${seed?.rewardProductId}`}`}
              />
            )}

            {error && <Alert type="error" showIcon title={error} />}
          </form>

          <VoucherPreviewCard
            type={type}
            title={title}
            pointsCost={pointsCost}
            discountAmount={discountAmount}
            rewardName={selectedReward?.name ?? seed?.rewardProductName ?? rewardDescription}
            availableQuantity={
              isEdit
                ? seed?.availableQuantity
                : isReward
                  ? selectedReward?.inventory.availableQuantity ?? null
                  : initialQuantity
            }
          />
        </div>
      </CmsFormDrawer>

      <ConfirmActionDialog
        open={confirming}
        onOpenChange={(next) => {
          if (!busy) setConfirming(next);
        }}
        title={isEdit ? "Xác nhận lưu thay đổi voucher?" : "Xác nhận tạo voucher?"}
        description={
          isEdit
            ? `Cập nhật thông tin cho “${title.trim()}” (${pointsCost.toLocaleString("vi-VN")} điểm).`
            : `Tạo voucher ${isReward ? "quà tặng" : "giảm giá"} “${title.trim()}” với mức đổi ${pointsCost.toLocaleString("vi-VN")} điểm.`
        }
        confirmLabel={isEdit ? "Xác nhận lưu" : "Xác nhận tạo"}
        busy={busy}
        onConfirm={() => void submitConfirmed()}
      />
    </>
  );
}
