import { useState } from "react";
import { Alert, Button, Card, Input, InputNumber, Select, Space, Switch, Tag, Tooltip } from "antd";
import { Plus, Question, Trash } from "@phosphor-icons/react";
import type { GamePrizeInput, GamePrizeType, GameProbabilityMode } from "../../../api/gamification-types";

export interface RewardOption {
  id: number;
  title: string;
  type: "DISCOUNT" | "REWARD";
  pointsCost: string;
}

const DEFAULT_PALETTE = [
  "#E11D48",
  "#F59E0B",
  "#0EA5E9",
  "#10B981",
  "#8B5CF6",
  "#F97316",
  "#EC4899",
  "#14B8A6",
];

interface Props {
  prizes: GamePrizeInput[];
  rewards: RewardOption[];
  probabilityMode: GameProbabilityMode;
  onChange: (next: GamePrizeInput[]) => void;
}

export function MerchantGamificationPrizeList({ prizes, rewards, probabilityMode, onChange }: Props) {
  const hasStockConfig = prizes.some((p) => p.virtualStock !== null || p.maxAwards !== null);
  const [showAdvanced, setShowAdvanced] = useState(hasStockConfig);
  const totalWeight = prizes.reduce((sum, p) => sum + (p.weight || 0), 0);

  function updateRow(idx: number, patch: Partial<GamePrizeInput>) {
    const next = prizes.map((item, i) => (i === idx ? { ...item, ...patch } : item));
    onChange(next);
  }

  function addRow() {
    if (prizes.length >= 12) return;
    const idx = prizes.length;
    onChange([
      ...prizes,
      {
        sortOrder: idx,
        label: `Ô thưởng #${idx + 1}`,
        colorHex: DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length],
        prizeType: "POINTS",
        pointsAmount: "10",
        loyaltyRewardId: null,
        weight: 20,
        virtualStock: null,
        maxAwards: null,
      },
    ]);
  }

  function removeRow(idx: number) {
    if (prizes.length <= 2) return;
    onChange(
      prizes
        .filter((_, i) => i !== idx)
        .map((item, i) => ({ ...item, sortOrder: i })),
    );
  }

  return (
    <div className="space-y-3">
      <Alert
        type="info"
        showIcon
        message={
          probabilityMode === "BY_WEIGHT"
            ? `Đang tính xác suất theo Trọng số (Tổng trọng số: ${totalWeight}).`
            : "Đang tính xác suất theo Tồn kho còn lại (ô không giới hạn sẽ chia đều phần còn lại)."
        }
      />

      <div className="flex items-center justify-between rounded-lg border border-stone-200 bg-stone-50 px-3 py-2">
        <span className="text-xs font-medium text-stone-700">
          Hiện cấu hình nâng cao (Tồn kho ảo &amp; Giới hạn trúng tối đa)
        </span>
        <Switch size="small" checked={showAdvanced || hasStockConfig} onChange={setShowAdvanced} />
      </div>

      {prizes.map((prize, idx) => {
        const pct = totalWeight > 0 ? ((prize.weight / totalWeight) * 100).toFixed(1) : "0.0";
        return (
          <Card
            key={prize.id ?? `new-${idx}`}
            size="small"
            title={
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={prize.colorHex}
                  onChange={(e) => updateRow(idx, { colorHex: e.target.value })}
                  className="h-6 w-6 cursor-pointer rounded border border-stone-300 bg-transparent p-0"
                  title="Chọn màu ô"
                />
                <span>Ô #{idx + 1}</span>
                {probabilityMode === "BY_WEIGHT" ? <Tag color="blue">{pct}%</Tag> : null}
              </div>
            }
            extra={
              <Button
                type="text"
                danger
                size="small"
                disabled={prizes.length <= 2}
                icon={<Trash size={15} />}
                onClick={() => removeRow(idx)}
              >
                Xóa
              </Button>
            }
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 text-xs font-medium text-stone-600">Tên hiển thị trên ô</div>
                <Input
                  value={prize.label}
                  maxLength={120}
                  onChange={(e) => updateRow(idx, { label: e.target.value })}
                />
              </div>

              <div>
                <div className="mb-1 text-xs font-medium text-stone-600">Loại phần thưởng</div>
                <Select<GamePrizeType>
                  style={{ width: "100%" }}
                  value={prize.prizeType}
                  onChange={(val) =>
                    updateRow(idx, {
                      prizeType: val,
                      pointsAmount: val === "POINTS" ? prize.pointsAmount ?? "10" : null,
                      loyaltyRewardId: val === "VOUCHER" || val === "REWARD" ? prize.loyaltyRewardId ?? rewards[0]?.id ?? null : null,
                    })
                  }
                  options={[
                    { value: "POINTS", label: "Điểm tích lũy" },
                    { value: "VOUCHER", label: "Voucher giảm giá" },
                    { value: "REWARD", label: "Quà tặng hiện vật" },
                    { value: "NO_PRIZE", label: "Chúc may mắn (Ô trượt)" },
                  ]}
                />
              </div>

              {prize.prizeType === "POINTS" ? (
                <div>
                  <div className="mb-1 text-xs font-medium text-stone-600">Số điểm thưởng</div>
                  <InputNumber
                    style={{ width: "100%" }}
                    min={1}
                    value={Number(prize.pointsAmount ?? 10)}
                    onChange={(val) => updateRow(idx, { pointsAmount: String(val ?? 10) })}
                  />
                </div>
              ) : null}

              {prize.prizeType === "VOUCHER" || prize.prizeType === "REWARD" ? (
                <div>
                  <div className="mb-1 text-xs font-medium text-stone-600">Chọn Voucher / Quà từ kho</div>
                  <Select
                    style={{ width: "100%" }}
                    showSearch
                    optionFilterProp="label"
                    value={prize.loyaltyRewardId ?? undefined}
                    onChange={(val) => {
                      const picked = rewards.find((r) => r.id === val);
                      updateRow(idx, {
                        loyaltyRewardId: val,
                        label: picked ? picked.title : prize.label,
                      });
                    }}
                    options={rewards
                      .filter((r) => (prize.prizeType === "VOUCHER" ? r.type === "DISCOUNT" : r.type === "REWARD"))
                      .map((r) => ({ value: r.id, label: r.title }))}
                    placeholder="Chọn phần thưởng..."
                  />
                </div>
              ) : null}

              <Space className="sm:col-span-2" wrap>
                <div>
                  <div className="mb-1 flex items-center gap-1 text-xs font-medium text-stone-600">
                    <span>Trọng số</span>
                    <Tooltip title="Độ lớn cơ hội trúng tương đối giữa các ô. Tỉ lệ = Trọng số ô / Tổng trọng số.">
                      <Question size={13} className="cursor-help text-stone-400" />
                    </Tooltip>
                  </div>
                  <InputNumber
                    min={0}
                    max={100000}
                    value={prize.weight}
                    onChange={(val) => updateRow(idx, { weight: Number(val ?? 0) })}
                  />
                </div>
                {showAdvanced || hasStockConfig ? (
                  <>
                    <div>
                      <div className="mb-1 flex items-center gap-1 text-xs font-medium text-stone-600">
                        <span>Tồn kho ảo</span>
                        <Tooltip title="Tổng số lần ô này có thể trúng trong chiến dịch. Để trống = không giới hạn.">
                          <Question size={13} className="cursor-help text-stone-400" />
                        </Tooltip>
                      </div>
                      <InputNumber
                        min={0}
                        value={prize.virtualStock}
                        placeholder="Không giới hạn"
                        onChange={(val) => updateRow(idx, { virtualStock: val === null ? null : Number(val) })}
                      />
                    </div>
                    <div>
                      <div className="mb-1 flex items-center gap-1 text-xs font-medium text-stone-600">
                        <span>Giới hạn trúng tối đa</span>
                        <Tooltip title="Trần cứng số giải tối đa được phép trao cho ô này. Để trống = không giới hạn.">
                          <Question size={13} className="cursor-help text-stone-400" />
                        </Tooltip>
                      </div>
                      <InputNumber
                        min={0}
                        value={prize.maxAwards}
                        placeholder="Không giới hạn"
                        onChange={(val) => updateRow(idx, { maxAwards: val === null ? null : Number(val) })}
                      />
                    </div>
                  </>
                ) : null}
              </Space>
            </div>
          </Card>
        );
      })}

      <Button
        type="dashed"
        block
        icon={<Plus size={15} />}
        disabled={prizes.length >= 12}
        onClick={addRow}
      >
        Thêm ô phần thưởng ({prizes.length}/12)
      </Button>
    </div>
  );
}
