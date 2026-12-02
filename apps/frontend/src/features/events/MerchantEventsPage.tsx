import { useEffect, useState, type FormEvent } from "react";
import { Alert, Button, Input } from "antd";
import { MagnifyingGlass, Plus } from "@phosphor-icons/react";
import { useAuthSession } from "../../api/auth-session";
import { createCommerceClient } from "../../api/commerce-http";
import { createEventsClient, translateEventError } from "../../api/events-client";
import type {
  CreateEventInput,
  EventStatus,
  MerchantEventDto,
  UpdateEventInput,
} from "../../api/events-types";
import { useResource } from "../../api/useResource";
import { EmptyState, ErrorState, LoadingState } from "../../components/ui";
import { ConfirmActionDialog } from "../../components/ui/ConfirmActionDialog";
import { CmsFilterBar, CmsPageHeader, CmsStatCard } from "../merchant/cms";
import { MerchantPagination } from "../merchant/cms/MerchantPagination";
import { EventFormDrawer } from "./EventFormDrawer";
import { EventDetailDrawer } from "./EventDetailDrawer";
import { MerchantEventsTable } from "./MerchantEventsTable";

const eventsApi = createEventsClient();
const commerceApi = createCommerceClient(import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000");

function errorText(reason: unknown): string {
  return translateEventError(reason instanceof Error ? reason.message : "Yêu cầu thất bại");
}

export function MerchantEventsPage() {
  const { accessToken } = useAuthSession();
  const token = accessToken ?? "";
  const [statusFilter, setStatusFilter] = useState<EventStatus | "">("");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [storeSlug, setStoreSlug] = useState<string | null>(null);

  const [formTarget, setFormTarget] = useState<MerchantEventDto | "new" | null>(null);
  const [detailTarget, setDetailTarget] = useState<MerchantEventDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MerchantEventDto | null>(null);
  const [publishTarget, setPublishTarget] = useState<MerchantEventDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [publishError, setPublishError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!token) return;
    let active = true;
    commerceApi
      .getOwnMerchant(token)
      .then((res) => {
        if (active && res?.merchant?.slug) setStoreSlug(res.merchant.slug);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [token]);

  const resource = useResource(
    () => eventsApi.listMerchantEvents({ status: statusFilter, q: searchQuery, page, limit }, token),
    [token, statusFilter, searchQuery, page, limit],
  );

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    setSearchQuery(searchInput.trim());
  }

  async function handleSaveEvent(payload: CreateEventInput | UpdateEventInput) {
    if (!formTarget || busy) return;
    setBusy(true);
    setFormError("");
    setNotice("");
    try {
      if (formTarget === "new") {
        await eventsApi.createMerchantEvent(payload as CreateEventInput, token);
        setNotice("Đã tạo sự kiện nháp.");
      } else {
        await eventsApi.updateMerchantEvent(formTarget.id, payload as UpdateEventInput, token);
        setNotice("Đã cập nhật sự kiện.");
      }
      setFormTarget(null);
      resource.reload();
    } catch (reason) {
      setFormError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }

  function requestTogglePublish(item: MerchantEventDto) {
    setPublishError("");
    setPublishTarget(item);
  }

  async function handleConfirmTogglePublish() {
    if (!publishTarget || busy) return;
    setBusy(true);
    setPublishError("");
    setNotice("");
    try {
      if (publishTarget.status === "DRAFT") {
        await eventsApi.publishMerchantEvent(publishTarget.id, token);
        setNotice(`Đã xuất bản "${publishTarget.title}".`);
      } else {
        await eventsApi.unpublishMerchantEvent(publishTarget.id, token);
        setNotice(`Đã chuyển "${publishTarget.title}" về trạng thái Nháp.`);
      }
      setPublishTarget(null);
      resource.reload();
    } catch (reason) {
      setPublishError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || busy) return;
    setBusy(true);
    setDeleteError("");
    setNotice("");
    try {
      await eventsApi.deleteMerchantEvent(deleteTarget.id, token);
      setNotice(`Đã xóa bản nháp "${deleteTarget.title}".`);
      setDeleteTarget(null);
      resource.reload();
    } catch (reason) {
      setDeleteError(errorText(reason));
    } finally {
      setBusy(false);
    }
  }

  const items = resource.data?.items ?? [];
  const pagination = resource.data?.pagination;
  const hasActiveFilters = Boolean(statusFilter || searchQuery);
  const nowMs = Date.now();
  const publishedCount = items.filter((item) => item.status === "PUBLISHED").length;
  const upcomingCount = items.filter(
    (item) => item.status === "PUBLISHED" && new Date(item.startAt).getTime() > nowMs,
  ).length;

  function clearFilters() {
    setStatusFilter("");
    setSearchInput("");
    setSearchQuery("");
    setPage(1);
  }

  return (
    <div className="merchant-cms">
      <CmsPageHeader
        title="Sự kiện"
        description="Quản lý bài giới thiệu sự kiện, ảnh bìa và lịch trình hiển thị tại trang công khai của cửa hàng."
        action={
          <Button
            type="primary"
            icon={<Plus size={16} />}
            onClick={() => {
              setFormError("");
              setFormTarget("new");
            }}
          >
            Tạo sự kiện
          </Button>
        }
      />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <CmsStatCard label="Tổng sự kiện" value={pagination?.totalItems ?? items.length} description="Theo bộ lọc hiện tại" />
        <CmsStatCard label="Đã xuất bản" value={publishedCount} description="Trên trang hiện tại" />
        <CmsStatCard label="Sắp diễn ra" value={upcomingCount} description="Sự kiện công khai chưa bắt đầu" />
      </div>

      <CmsFilterBar label="Bộ lọc sự kiện">
        <form onSubmit={handleSearchSubmit} className="flex min-w-[240px] flex-1 items-center gap-2">
          <Input
            aria-label="Tìm kiếm sự kiện"
            prefix={<MagnifyingGlass size={15} className="text-[#738879]" />}
            placeholder="Tìm theo tiêu đề hoặc địa điểm..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            allowClear
            onClear={() => {
              setSearchInput("");
              setPage(1);
              setSearchQuery("");
            }}
          />
          <Button htmlType="submit">Tìm</Button>
        </form>
        <select
          aria-label="Lọc theo trạng thái"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value as EventStatus | "");
          }}
          className="h-9 rounded-lg border border-[#d6dfd4] bg-white px-3 text-sm text-[#1f3829] focus:border-[#356b43] focus:outline-none"
        >
          <option value="">Tất cả trạng thái</option>
          <option value="DRAFT">Nháp</option>
          <option value="PUBLISHED">Đã xuất bản</option>
        </select>
        {hasActiveFilters && (
          <Button onClick={clearFilters}>Đặt lại</Button>
        )}
      </CmsFilterBar>

      {notice && <Alert type="success" showIcon title={notice} className="mb-4" />}

      {resource.loading ? (
        <LoadingState cards={3} />
      ) : resource.error ? (
        <ErrorState message={translateEventError(resource.error)} retry={resource.reload} />
      ) : items.length === 0 ? (
        <EmptyState
          title={hasActiveFilters ? "Không tìm thấy sự kiện" : "Chưa có sự kiện"}
          description={
            hasActiveFilters
              ? "Thử đổi từ khóa hoặc trạng thái để xem thêm sự kiện."
              : "Tạo sự kiện mới để thông báo workshop, buổi ra mắt sản phẩm hoặc hoạt động cộng đồng."
          }
          action={
            hasActiveFilters ? (
              <Button onClick={clearFilters}>Xóa bộ lọc</Button>
            ) : (
              <Button
                type="primary"
                onClick={() => {
                  setFormError("");
                  setFormTarget("new");
                }}
              >
                Tạo sự kiện đầu tiên
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-4">
          <MerchantEventsTable
            items={items}
            storeSlug={storeSlug}
            busy={busy}
            onViewDetail={(target) => setDetailTarget(target)}
            onEdit={(target) => {
              setFormError("");
              setFormTarget(target);
            }}
            onTogglePublish={requestTogglePublish}
            onDelete={(target) => {
              setDeleteError("");
              setDeleteTarget(target);
            }}
          />

          {pagination && (
            <MerchantPagination
              page={pagination.page}
              limit={pagination.limit}
              totalItems={pagination.totalItems}
              onChange={(nextPage, nextLimit) => {
                setPage(nextPage);
                setLimit(nextLimit);
              }}
            />
          )}
        </div>
      )}

      <EventFormDrawer
        target={formTarget}
        token={token}
        busy={busy}
        error={formError}
        onClose={() => setFormTarget(null)}
        onSubmit={handleSaveEvent}
      />

      <EventDetailDrawer
        event={detailTarget}
        storeSlug={storeSlug}
        onClose={() => setDetailTarget(null)}
        onEdit={(target) => {
          setFormError("");
          setFormTarget(target);
        }}
      />

      <ConfirmActionDialog
        open={publishTarget !== null}
        onOpenChange={(open) => {
          if (!open && !busy) {
            setPublishTarget(null);
            setPublishError("");
          }
        }}
        title={publishTarget?.status === "DRAFT" ? "Xuất bản sự kiện?" : "Gỡ sự kiện khỏi trang công khai?"}
        description={
          publishTarget?.status === "DRAFT"
            ? `“${publishTarget.title}” sẽ hiển thị trên trang sự kiện công khai của cửa hàng.`
            : `“${publishTarget?.title}” sẽ không còn hiển thị công khai. Nội dung vẫn được giữ ở trạng thái nháp.`
        }
        confirmLabel={publishTarget?.status === "DRAFT" ? "Xác nhận xuất bản" : "Xác nhận gỡ xuất bản"}
        busy={busy}
        error={publishError}
        onConfirm={handleConfirmTogglePublish}
      />
      <ConfirmActionDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Xóa bản nháp sự kiện?"
        description={
          deleteTarget ? `Bản nháp "${deleteTarget.title}" sẽ bị xóa vĩnh viễn và không thể khôi phục.` : ""
        }
        confirmLabel="Xóa bản nháp"
        destructive
        busy={busy}
        error={deleteError}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
