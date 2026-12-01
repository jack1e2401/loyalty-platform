import { Collapse, Input, InputNumber, Select, Switch, Tabs, Tooltip } from "antd";
import { Question } from "@phosphor-icons/react";
import type {
  GameFloatingPosition,
  GamePrizeInput,
  GameProbabilityMode,
  GameType,
} from "../../../api/gamification-types";
import { RichTextEditor } from "../../../components/ui/RichTextEditor";
import { MerchantGamificationPrizeList, type RewardOption } from "./MerchantGamificationPrizeList";

function FieldLabel({ text, tip }: { text: string; tip?: string }) {
  return (
    <div className="mb-1 flex items-center gap-1 text-xs font-semibold text-stone-700">
      <span>{text}</span>
      {tip ? (
        <Tooltip title={tip}>
          <Question size={13} className="cursor-help text-stone-400" />
        </Tooltip>
      ) : null}
    </div>
  );
}

export interface MerchantGamificationFormTabsProps {
  locked: boolean;
  title: string;
  setTitle: (v: string) => void;
  gameType: GameType;
  setGameType: (v: GameType) => void;
  primaryColor: string;
  setPrimaryColor: (v: string) => void;
  startsAt: string;
  setStartsAt: (v: string) => void;
  endsAt: string;
  setEndsAt: (v: string) => void;
  description: string;
  setDescription: (v: string) => void;
  floatingEnabled: boolean;
  setFloatingEnabled: (v: boolean) => void;
  floatingPosition: GameFloatingPosition;
  setFloatingPosition: (v: GameFloatingPosition) => void;
  floatingButtonLabel: string;
  setFloatingButtonLabel: (v: string) => void;
  isFeatured: boolean;
  setIsFeatured: (v: boolean) => void;
  rulesHtml: string;
  setRulesHtml: (v: string) => void;
  onUploadImage: (file: File) => Promise<string>;
  probabilityMode: GameProbabilityMode;
  setProbabilityMode: (v: GameProbabilityMode) => void;
  pityThreshold: number | null;
  setPityThreshold: (v: number | null) => void;
  initialFreeTurns: number;
  setInitialFreeTurns: (v: number) => void;
  dailyFreeTurns: number;
  setDailyFreeTurns: (v: number) => void;
  turnPointCost: number | null;
  setTurnPointCost: (v: number | null) => void;
  maxPointExchangePerDay: number | null;
  setMaxPointExchangePerDay: (v: number | null) => void;
  maxPlaysPerDay: number | null;
  setMaxPlaysPerDay: (v: number | null) => void;
  prizes: GamePrizeInput[];
  setPrizes: (v: GamePrizeInput[]) => void;
  rewards: RewardOption[];
}

export function MerchantGamificationFormTabs(props: MerchantGamificationFormTabsProps) {
  return (
    <Tabs
      items={[
        {
          key: "general",
          label: "1. Cơ bản & Hiển thị",
          children: (
            <div className="space-y-4">
              <div>
                <FieldLabel text="Tên chiến dịch *" tip="Tên hiển thị cho khách hàng ở đầu popup minigame." />
                <Input value={props.title} onChange={(e) => props.setTitle(e.target.value)} placeholder="VD: Vòng quay Mùa Hè rực rỡ" />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel text="Loại minigame" tip="Hình thức chơi trên Storefront. Sẽ khóa sau khi kích hoạt." />
                  <Select<GameType>
                    style={{ width: "100%" }}
                    disabled={props.locked}
                    value={props.gameType}
                    onChange={props.setGameType}
                    options={[
                      { value: "LUCKY_WHEEL", label: "Vòng quay may mắn" },
                      { value: "SCRATCH_CARD", label: "Thẻ cào may mắn" },
                      { value: "GIFT_BOX", label: "Hộp quà bí ẩn" },
                    ]}
                  />
                </div>
                <div>
                  <FieldLabel text="Màu chủ đạo" tip="Màu điểm nhấn cho nút bấm và khung minigame." />
                  <div className="flex items-center gap-2">
                    <input type="color" value={props.primaryColor} onChange={(e) => props.setPrimaryColor(e.target.value)} className="h-8 w-10 cursor-pointer rounded border border-stone-300" />
                    <Input value={props.primaryColor} onChange={(e) => props.setPrimaryColor(e.target.value)} />
                  </div>
                </div>
                <div>
                  <FieldLabel text="Bắt đầu" />
                  <Input type="datetime-local" value={props.startsAt} onChange={(e) => props.setStartsAt(e.target.value)} />
                </div>
                <div>
                  <FieldLabel text="Kết thúc" />
                  <Input type="datetime-local" value={props.endsAt} onChange={(e) => props.setEndsAt(e.target.value)} />
                </div>
              </div>

              <Collapse
                ghost
                className="rounded-xl border border-stone-200 bg-stone-50"
                items={[
                  {
                    key: "advanced-display",
                    label: <span className="text-xs font-semibold text-stone-700">Cấu hình nâng cao: Nút nổi, Mô tả &amp; Thể lệ (Tùy chọn)</span>,
                    children: (
                      <div className="space-y-4">
                        <div>
                          <FieldLabel text="Mô tả ngắn" />
                          <Input.TextArea rows={2} value={props.description} onChange={(e) => props.setDescription(e.target.value)} placeholder="Giới thiệu ngắn gọn về chương trình..." />
                        </div>
                        <div className="grid grid-cols-1 gap-3 rounded-lg border border-stone-200 bg-white p-3 sm:grid-cols-3">
                          <div className="flex items-center justify-between sm:flex-col sm:items-start sm:gap-1">
                            <FieldLabel text="Hiện nút nổi Storefront" tip="Hiển thị nút tròn kêu gọi chơi ở góc trang cửa hàng." />
                            <Switch checked={props.floatingEnabled} onChange={props.setFloatingEnabled} />
                          </div>
                          <div>
                            <FieldLabel text="Vị trí nút nổi" />
                            <Select<GameFloatingPosition>
                              style={{ width: "100%" }}
                              value={props.floatingPosition}
                              onChange={props.setFloatingPosition}
                              options={[
                                { value: "RIGHT", label: "Góc phải" },
                                { value: "LEFT", label: "Góc trái" },
                              ]}
                            />
                          </div>
                          <div>
                            <FieldLabel text="Nhãn nút nổi" />
                            <Input value={props.floatingButtonLabel} onChange={(e) => props.setFloatingButtonLabel(e.target.value)} placeholder="Quay thưởng" />
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Switch checked={props.isFeatured} onChange={props.setIsFeatured} />
                          <span className="text-xs text-stone-700">Đặt làm chiến dịch nổi bật mặc định trên Storefront</span>
                        </div>
                        <div>
                          <FieldLabel text="Thể lệ chi tiết (Rich Text)" />
                          <RichTextEditor
                            value={props.rulesHtml}
                            onChange={props.setRulesHtml}
                            onUploadImage={props.onUploadImage}
                            placeholder="Nhập thể lệ tham gia, điều kiện nhận thưởng..."
                            minHeight={150}
                          />
                        </div>
                      </div>
                    ),
                  },
                ]}
              />
            </div>
          ),
        },
        {
          key: "turns",
          label: "2. Lượt chơi",
          children: (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel text="Lượt miễn phí mỗi ngày" tip="Số lượt tặng miễn phí hằng ngày cho mỗi thành viên." />
                  <InputNumber style={{ width: "100%" }} disabled={props.locked} min={0} max={100} value={props.dailyFreeTurns} onChange={(v) => props.setDailyFreeTurns(Number(v ?? 0))} />
                </div>
                <div>
                  <FieldLabel text="Số điểm để đổi 1 lượt (Tùy chọn)" tip="Để trống nếu chỉ cho chơi bằng lượt miễn phí hoặc lượt từ nhiệm vụ." />
                  <InputNumber style={{ width: "100%" }} disabled={props.locked} min={1} value={props.turnPointCost} onChange={props.setTurnPointCost} placeholder="Không cho đổi điểm" />
                </div>
              </div>

              <Collapse
                ghost
                className="rounded-xl border border-stone-200 bg-stone-50"
                items={[
                  {
                    key: "advanced-turns",
                    label: <span className="text-xs font-semibold text-stone-700">Cấu hình nâng cao: Xác suất, Pity &amp; Giới hạn ngày (Tùy chọn)</span>,
                    children: (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div>
                          <FieldLabel text="Chế độ tính xác suất" tip="Theo trọng số: chia theo trọng số ô. Theo tồn kho: ưu tiên theo số lượng còn lại." />
                          <Select<GameProbabilityMode>
                            style={{ width: "100%" }}
                            disabled={props.locked}
                            value={props.probabilityMode}
                            onChange={props.setProbabilityMode}
                            options={[
                              { value: "BY_WEIGHT", label: "Theo trọng số (Weight)" },
                              { value: "BY_REMAINING_STOCK", label: "Theo tồn kho còn lại" },
                            ]}
                          />
                        </div>
                        <div>
                          <FieldLabel text="Bảo hiểm Pity (số lượt trượt tối đa)" tip="Trượt liên tiếp N lần thì lượt sau tự động trúng quà." />
                          <InputNumber style={{ width: "100%" }} min={1} max={100} value={props.pityThreshold} onChange={props.setPityThreshold} placeholder="Không bật" />
                        </div>
                        <div>
                          <FieldLabel text="Lượt miễn phí khởi tạo" tip="Tặng thêm 1 lần duy nhất khi khách mở chiến dịch lần đầu." />
                          <InputNumber style={{ width: "100%" }} disabled={props.locked} min={0} max={100} value={props.initialFreeTurns} onChange={(v) => props.setInitialFreeTurns(Number(v ?? 0))} />
                        </div>
                        <div>
                          <FieldLabel text="Giới hạn đổi lượt / ngày" tip="Số lượt tối đa mỗi khách được đổi bằng điểm trong 1 ngày." />
                          <InputNumber style={{ width: "100%" }} min={1} value={props.maxPointExchangePerDay} onChange={props.setMaxPointExchangePerDay} placeholder="Không giới hạn" />
                        </div>
                        <div>
                          <FieldLabel text="Giới hạn tổng lượt chơi / ngày" tip="Tổng số lượt tối đa mỗi khách được chơi trong 1 ngày." />
                          <InputNumber style={{ width: "100%" }} min={1} value={props.maxPlaysPerDay} onChange={props.setMaxPlaysPerDay} placeholder="Không giới hạn" />
                        </div>
                      </div>
                    ),
                  },
                ]}
              />
            </div>
          ),
        },
        {
          key: "prizes",
          label: `3. Giải thưởng (${props.prizes.length})`,
          children: (
            <MerchantGamificationPrizeList
              prizes={props.prizes}
              rewards={props.rewards}
              probabilityMode={props.probabilityMode}
              onChange={props.setPrizes}
            />
          ),
        },
      ]}
    />
  );
}
