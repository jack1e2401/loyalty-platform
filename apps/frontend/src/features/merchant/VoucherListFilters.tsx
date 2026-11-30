import { Input, Select, Tabs } from "antd";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { CmsFilterBar } from "./cms";

export type VoucherTypeFilter = "" | "DISCOUNT" | "REWARD";
export type VoucherStatusFilter = "" | "active" | "inactive";
export type VoucherSortFilter = "newest" | "name" | "points";

type Props = {
  counts?: { all: number; discount: number; reward: number };
  type: VoucherTypeFilter;
  q: string;
  status: VoucherStatusFilter;
  sort: VoucherSortFilter;
  onType(value: VoucherTypeFilter): void;
  onQuery(value: string): void;
  onStatus(value: VoucherStatusFilter): void;
  onSort(value: VoucherSortFilter): void;
};

export function VoucherListFilters({ counts, type, q, status, sort, onType, onQuery, onStatus, onSort }: Props) {
  return (
    <div className="space-y-3">
      <Tabs
        activeKey={type}
        onChange={(key) => onType(key as VoucherTypeFilter)}
        items={[
          { key: "", label: counts ? `Tất cả (${counts.all})` : "Tất cả" },
          { key: "DISCOUNT", label: counts ? `Giảm giá (${counts.discount})` : "Giảm giá" },
          { key: "REWARD", label: counts ? `Quà tặng (${counts.reward})` : "Quà tặng" },
        ]}
      />
      <CmsFilterBar label="Bộ lọc voucher">
        <Input
          allowClear
          aria-label="Tìm kiếm tên voucher"
          placeholder="Tìm kiếm tên voucher..."
          prefix={<MagnifyingGlass size={16} className="text-[#718075]" />}
          value={q}
          maxLength={191}
          onChange={(e) => onQuery(e.target.value)}
          className="min-w-56 flex-1"
        />
        <Select
          aria-label="Trạng thái"
          value={status}
          onChange={(val) => onStatus(val as VoucherStatusFilter)}
          style={{ minWidth: 170 }}
          options={[
            { value: "", label: "Trạng thái: Tất cả" },
            { value: "active", label: "Đang hoạt động" },
            { value: "inactive", label: "Đã tắt" },
          ]}
        />
        <Select
          aria-label="Sắp xếp"
          value={sort}
          onChange={(val) => onSort(val as VoucherSortFilter)}
          style={{ minWidth: 180 }}
          options={[
            { value: "newest", label: "Mới nhất" },
            { value: "name", label: "Tên A–Z" },
            { value: "points", label: "Điểm đổi tăng dần" },
          ]}
        />
      </CmsFilterBar>
    </div>
  );
}
