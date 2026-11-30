import { Link } from "react-router-dom";
import { Button, Space, Switch, Tooltip, Typography, type TableColumnsType } from "antd";
import { CopySimple, PencilSimple, PlusCircle } from "@phosphor-icons/react";
import type { VoucherDefinitionDto } from "../../api/commerce-types";
import { money } from "../../lib/utils";
import { CmsDataTable, CmsStatusTag } from "./cms";

type Props = {
  definitions: VoucherDefinitionDto[];
  loading?: boolean;
  busyId: number | null;
  onRequestToggle: (definition: VoucherDefinitionDto) => void;
  onEdit: (definition: VoucherDefinitionDto) => void;
  onDuplicate: (definition: VoucherDefinitionDto) => void;
};

export function MerchantVouchersTable({
  definitions,
  loading,
  busyId,
  onRequestToggle,
  onEdit,
  onDuplicate,
}: Props) {
  const columns: TableColumnsType<VoucherDefinitionDto> = [
    {
      title: "Tên voucher",
      dataIndex: "title",
      key: "title",
      width: "28%",
      render: (_, record) => {
        const isDiscount = record.type === "DISCOUNT";
        const terms =
          isDiscount && record.discountAmount
            ? `Giảm trực tiếp ${money(Number(record.discountAmount))}`
            : record.rewardProductName
              ? `Sản phẩm kho: ${record.rewardProductName}`
              : record.rewardDescription;
        return (
          <div>
            <Typography.Text strong className="block text-[#20392a]">
              {record.title}
            </Typography.Text>
            {terms && (
              <Typography.Text type="secondary" className="text-xs">
                {terms}
              </Typography.Text>
            )}
          </div>
        );
      },
    },
    {
      title: "Loại",
      dataIndex: "type",
      key: "type",
      width: "12%",
      render: (val: VoucherDefinitionDto["type"]) => (
        <CmsStatusTag
          tone={val === "DISCOUNT" ? "success" : "warning"}
          label={val === "DISCOUNT" ? "Giảm giá" : "Quà tặng"}
        />
      ),
    },
    {
      title: "Điểm đổi",
      dataIndex: "pointsCost",
      key: "pointsCost",
      width: "12%",
      render: (points: number) => (
        <span className="font-semibold tabular-nums">{points.toLocaleString("vi-VN")} điểm</span>
      ),
    },
    {
      title: "Tồn kho / Đã phát hành",
      key: "inventory",
      width: "21%",
      render: (_, record) => {
        const isDiscount = record.type === "DISCOUNT";
        const lowStock = record.availableQuantity !== null && record.availableQuantity <= 5;
        const outOfStock = record.availableQuantity !== null && record.availableQuantity <= 0;
        return (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm tabular-nums">
                {isDiscount
                  ? `${record.availableQuantity ?? "—"} / ${record.issuedQuantity ?? "—"} lượt`
                  : `${record.availableQuantity ?? "—"} quà còn lại`}
              </span>
              {outOfStock ? (
                <CmsStatusTag tone="error" label="Hết lượt" />
              ) : lowStock ? (
                <CmsStatusTag tone="warning" label="Sắp hết" />
              ) : null}
            </div>
            {isDiscount ? (
              <Link
                to={`/merchant/inventory/voucher/${record.id}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#315e3c] hover:underline"
              >
                <PlusCircle size={13} /> Nhập thêm lượt
              </Link>
            ) : (
              <Link
                to="/merchant/orders?tab=rewards"
                className="inline-block text-xs font-semibold text-[#315e3c] hover:underline"
              >
                Hàng đợi trao quà
              </Link>
            )}
          </div>
        );
      },
    },
    {
      title: "Trạng thái",
      dataIndex: "isActive",
      key: "isActive",
      width: "14%",
      render: (isActive: boolean, record) => (
        <Space size={8}>
          <Switch
            size="small"
            checked={isActive}
            disabled={busyId !== null}
            aria-label={`${isActive ? "Tắt" : "Bật"} voucher ${record.title}`}
            onChange={() => onRequestToggle(record)}
          />
          <CmsStatusTag
            tone={isActive ? "success" : "neutral"}
            label={isActive ? "Hoạt động" : "Đã tắt"}
          />
        </Space>
      ),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: "13%",
      align: "right",
      render: (_, record) => (
        <Space size={4}>
          <Tooltip title="Chỉnh sửa">
            <Button
              type="text"
              size="small"
              aria-label={`Sửa voucher ${record.title}`}
              icon={<PencilSimple size={16} />}
              onClick={() => onEdit(record)}
            />
          </Tooltip>
          <Tooltip title="Nhân bản">
            <Button
              type="text"
              size="small"
              aria-label={`Nhân bản voucher ${record.title}`}
              icon={<CopySimple size={16} />}
              onClick={() => onDuplicate(record)}
            />
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <CmsDataTable<VoucherDefinitionDto>
      label="Danh sách voucher"
      rowKey="id"
      loading={loading}
      columns={columns}
      rows={definitions}
      pagination={false}
    />
  );
}
