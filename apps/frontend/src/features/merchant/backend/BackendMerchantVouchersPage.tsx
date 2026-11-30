import { useMemo, useState } from "react";
import { Alert, Button } from "antd";
import { ArrowsClockwise, Plus } from "@phosphor-icons/react";
import type { VoucherDefinitionDto } from "../../../api/commerce-types";
import { useResource } from "../../../api/useResource";
import { EmptyState, ErrorState } from "../../../components/ui";
import { ConfirmActionDialog } from "../../../components/ui/ConfirmActionDialog";
import { CmsPageHeader, CmsStatCard } from "../cms";
import { MerchantPagination } from "../cms/MerchantPagination";
import { api, message, useToken } from "../merchant-page-support";
import { MerchantVouchersTable } from "../MerchantVouchersTable";
import {
  VoucherListFilters,
  type VoucherSortFilter,
  type VoucherStatusFilter,
  type VoucherTypeFilter,
} from "../VoucherListFilters";
import { VoucherFormDrawer, type VoucherDrawerMode } from "./VoucherFormDrawer";

export function MerchantVouchers() {
  const token = useToken();
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [type, setType] = useState<VoucherTypeFilter>("");
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<VoucherStatusFilter>("");
  const [sort, setSort] = useState<VoucherSortFilter>("newest");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [drawerMode, setDrawerMode] = useState<VoucherDrawerMode>(null);
  const [toggleTarget, setToggleTarget] = useState<VoucherDefinitionDto | null>(null);
  const [toggleError, setToggleError] = useState("");
  const [notice, setNotice] = useState("");

  const resource = useResource(
    () =>
      api.listMerchantVoucherDefinitions(token, {
        page,
        limit,
        q: q.trim() || undefined,
        type: type || undefined,
        status: status || undefined,
        sort,
      }),
    [token, page, limit, q, type, status, sort],
  );

  const definitions = resource.data?.definitions ?? [];
  const counts = resource.data?.counts;
  const stats = useMemo(() => {
    const activeInPage = definitions.filter((d) => d.isActive).length;
    const lowStockInPage = definitions.filter(
      (d) => d.availableQuantity !== null && d.availableQuantity <= 5,
    ).length;
    return { activeInPage, lowStockInPage };
  }, [definitions]);

  async function confirmToggle() {
    if (!toggleTarget || busyId !== null) return;
    setBusyId(toggleTarget.id);
    setToggleError("");
    setNotice("");
    try {
      const response = await api.updateVoucherDefinition(
        toggleTarget.id,
        { isActive: !toggleTarget.isActive },
        token,
      );
      resource.setData((current) =>
        current
          ? {
              ...current,
              definitions: current.definitions.map((item) =>
                item.id === response.definition.id ? response.definition : item,
              ),
            }
          : null,
      );
      setNotice(
        `Đã ${response.definition.isActive ? "bật" : "tắt"} voucher “${response.definition.title}”.`,
      );
      setToggleTarget(null);
      resource.reload();
    } catch (reason) {
      setToggleError(message(reason));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <CmsPageHeader
        title="Voucher & Quà tặng"
        description="Quản lý mã giảm giá (áp dụng khi thanh toán) và quà tặng hiện vật (chờ xác nhận trao quà)."
        action={
          <>
            <Button
              icon={<ArrowsClockwise size={16} />}
              onClick={() => resource.reload()}
              loading={resource.loading}
            >
              Tải lại
            </Button>
            <Button
              type="primary"
              icon={<Plus size={16} />}
              onClick={() => setDrawerMode({ kind: "create" })}
            >
              + Tạo voucher
            </Button>
          </>
        }
      />

      {notice && <Alert type="success" showIcon closable onClose={() => setNotice("")} title={notice} className="mb-4" />}

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <CmsStatCard
          label="Tổng chương trình"
          value={counts?.all ?? definitions.length}
          description={
            counts ? `${counts.discount} giảm giá · ${counts.reward} quà tặng` : undefined
          }
        />
        <CmsStatCard
          label="Đang hoạt động (trang này)"
          value={stats.activeInPage}
          description="Hiển thị trên app Member"
        />
        <CmsStatCard
          label="Sắp hết / Hết lượt"
          value={stats.lowStockInPage}
          description="Số lượng khả dụng <= 5"
        />
      </div>

      <VoucherListFilters
        counts={counts}
        type={type}
        q={q}
        status={status}
        sort={sort}
        onType={(value) => {
          setType(value);
          setPage(1);
        }}
        onQuery={(value) => {
          setQ(value);
          setPage(1);
        }}
        onStatus={(value) => {
          setStatus(value);
          setPage(1);
        }}
        onSort={(value) => {
          setSort(value);
          setPage(1);
        }}
      />

      {resource.error ? (
        <ErrorState message={resource.error} retry={resource.reload} />
      ) : !resource.loading && !definitions.length ? (
        <EmptyState
          title="Không có voucher phù hợp"
          description="Thử thay đổi bộ lọc hoặc tạo voucher mới."
        />
      ) : (
        <MerchantVouchersTable
          definitions={definitions}
          loading={resource.loading}
          busyId={busyId}
          onRequestToggle={(definition) => {
            setToggleError("");
            setToggleTarget(definition);
          }}
          onEdit={(definition) => setDrawerMode({ kind: "edit", definition })}
          onDuplicate={(definition) => setDrawerMode({ kind: "create", seed: definition })}
        />
      )}

      {resource.data?.pagination && (
        <MerchantPagination
          page={resource.data.pagination.page}
          limit={resource.data.pagination.limit}
          totalItems={resource.data.pagination.totalItems}
          onChange={(nextPage, nextLimit) => {
            setPage(nextPage);
            setLimit(nextLimit);
          }}
        />
      )}

      <VoucherFormDrawer
        mode={drawerMode}
        token={token}
        onClose={() => setDrawerMode(null)}
        onSaved={(definition, action) => {
          setDrawerMode(null);
          if (action === "create") setPage(1);
          setNotice(
            action === "create"
              ? `Đã tạo voucher “${definition.title}”.`
              : `Đã cập nhật voucher “${definition.title}”.`,
          );
          resource.reload();
        }}
      />

      <ConfirmActionDialog
        open={toggleTarget !== null}
        onOpenChange={(open) => {
          if (!open && busyId === null) {
            setToggleTarget(null);
            setToggleError("");
          }
        }}
        title={toggleTarget?.isActive ? "Tắt voucher?" : "Bật voucher?"}
        description={
          toggleTarget?.isActive
            ? `Khách hàng sẽ không thể đổi voucher “${toggleTarget.title}” cho tới khi bạn bật lại.`
            : `Voucher “${toggleTarget?.title ?? ""}” sẽ hiển thị lại để khách hàng đổi điểm.`
        }
        confirmLabel={toggleTarget?.isActive ? "Tắt voucher" : "Bật voucher"}
        busy={busyId !== null}
        error={toggleError}
        onConfirm={() => void confirmToggle()}
      />
    </>
  );
}
