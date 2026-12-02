import { useState, type FormEvent } from "react";
import { ArrowClockwise, ArrowLeft, LockSimple, LockSimpleOpen, MagnifyingGlass, UserPlus } from "@phosphor-icons/react";
import { Alert, Button, Empty, Input, Modal, Skeleton, type TableColumnsType } from "antd";
import { Link } from "react-router-dom";
import { createAnalyticsClient } from "../../api/analytics-client";
import { useAuthSession } from "../../api/auth-session";
import { hasMerchantPermission } from "../auth/RequireRole";
import { useResource } from "../../api/useResource";
import { CmsCard, CmsDataTable, CmsFilterBar, CmsPageHeader, CmsStatusTag } from "../merchant/cms";
import { MerchantPagination } from "../merchant/cms/MerchantPagination";
import { CustomerStatusActionModal, type CustomerStatusTarget } from "./CustomerStatusActionModal";

const analyticsApi = createAnalyticsClient(import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000");

export function MerchantBlacklistPage() {
  const { accessToken, user } = useAuthSession();
  const canManage = hasMerchantPermission(user, "customers.manage");

  const [draftQuery, setDraftQuery] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [statusTarget, setStatusTarget] = useState<CustomerStatusTarget | null>(null);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [pickerDraft, setPickerDraft] = useState("");
  const [pickerQuery, setPickerQuery] = useState("");

  const resource = useResource(
    () =>
      analyticsApi.listMerchantCustomers(
        { q, accountStatus: "SUSPENDED", sortBy: "joinedAt", sortOrder: "desc", page, limit },
        accessToken!,
      ),
    [accessToken, q, page, limit],
  );

  const activeCandidates = useResource(
    () =>
      addModalOpen && accessToken
        ? analyticsApi.listMerchantCustomers(
            { q: pickerQuery, accountStatus: "ACTIVE", sortBy: "joinedAt", sortOrder: "desc", page: 1, limit: 10 },
            accessToken,
          )
        : Promise.resolve(null),
    [addModalOpen, accessToken, pickerQuery],
  );

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQ(draftQuery.trim());
    setPage(1);
  }

  function handlePickerSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPickerQuery(pickerDraft.trim());
  }

  const items = resource.data?.items ?? [];
  const pagination = resource.data?.pagination ?? { page: 1, limit, totalItems: 0, totalPages: 0 };

  const columns: TableColumnsType<(typeof items)[number]> = [
    {
      title: "Khách hàng",
      key: "customer",
      width: 260,
      render: (_: unknown, item) => (
        <div className="min-w-0 break-all">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/merchant/customers/${item.memberId}`} className="font-bold text-[#20392a] hover:text-[#356b43]">
              {item.name || item.email}
            </Link>
            <CmsStatusTag label="Đã khóa" tone="error" />
          </div>
          {item.name ? <div className="mt-0.5 text-xs text-[#68776d]">{item.email}</div> : null}
          <div className="mt-0.5 text-xs text-[#68776d]">
            #{item.memberId}
            {item.phone ? ` · ${item.phone}` : ""}
          </div>
        </div>
      ),
    },
    {
      title: "Ngày tham gia",
      dataIndex: "joinedAt",
      key: "joinedAt",
      width: 130,
      render: (joinedAt: string) => (
        <time dateTime={joinedAt} className="text-xs text-[#68776d]">
          {new Date(joinedAt).toLocaleDateString("vi-VN")}
        </time>
      ),
    },
    {
      title: "Điểm khả dụng",
      dataIndex: "availablePoints",
      key: "availablePoints",
      align: "right",
      width: 140,
      render: (points: number) => (
        <span className="font-semibold text-[#20392a] tabular-nums">{points.toLocaleString("vi-VN")}</span>
      ),
    },
    {
      title: "Đơn đã trả",
      dataIndex: "paidOrderCount",
      key: "paidOrderCount",
      align: "right",
      width: 110,
      render: (count: number) => <span className="font-semibold text-[#20392a] tabular-nums">{count}</span>,
    },
    {
      title: "Thao tác",
      key: "actions",
      align: "right",
      width: canManage ? 200 : 110,
      render: (_: unknown, item) => (
        <div className="flex justify-end gap-2">
          <Link to={`/merchant/customers/${item.memberId}`}>
            <Button size="small">Chi tiết</Button>
          </Link>
          {canManage ? (
            <Button
              size="small"
              icon={<LockSimpleOpen size={14} />}
              onClick={() =>
                setStatusTarget({
                  memberId: item.memberId,
                  name: item.name,
                  email: item.email,
                  accountStatus: item.accountStatus,
                })
              }
            >
              Mở khóa
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  const candidateItems = activeCandidates.data?.items ?? [];

  return (
    <section className="grid min-w-0 gap-5">
      <CmsPageHeader
        title="Danh sách đen"
        description="Các tài khoản khách hàng đang bị tạm khóa (SUSPENDED) và không thể đăng nhập."
        action={
          <>
            <Link to="/merchant/customers">
              <Button icon={<ArrowLeft size={15} />}>Danh sách khách hàng</Button>
            </Link>
            <Button icon={<ArrowClockwise size={15} />} loading={resource.loading} onClick={resource.reload}>
              Làm mới
            </Button>
            {canManage ? (
              <Button
                type="primary"
                icon={<UserPlus size={15} />}
                onClick={() => {
                  setPickerDraft("");
                  setPickerQuery("");
                  setAddModalOpen(true);
                }}
              >
                Thêm vào danh sách đen
              </Button>
            ) : null}
          </>
        }
      />

      <form onSubmit={handleSearch}>
        <CmsFilterBar label="Tìm kiếm trong danh sách đen" className="mb-0">
          <Input
            allowClear
            type="search"
            placeholder="Tìm theo tên, email hoặc số điện thoại..."
            prefix={<MagnifyingGlass size={15} className="text-[#68776d]" />}
            value={draftQuery}
            maxLength={191}
            onChange={(event) => setDraftQuery(event.target.value)}
            className="min-w-[220px] flex-1"
          />
          <Button type="primary" htmlType="submit">
            Tìm
          </Button>
          {q ? (
            <Button
              onClick={() => {
                setDraftQuery("");
                setQ("");
                setPage(1);
              }}
            >
              Đặt lại
            </Button>
          ) : null}
        </CmsFilterBar>
      </form>

      {resource.error && !resource.data ? (
        <Alert
          role="alert"
          type="error"
          showIcon
          title="Không tải được danh sách đen"
          description={resource.error}
          action={
            <Button size="small" onClick={resource.reload}>
              Thử lại
            </Button>
          }
        />
      ) : null}

      {resource.loading && !resource.data ? (
        <CmsCard>
          <Skeleton active paragraph={{ rows: 5 }} />
        </CmsCard>
      ) : !items.length ? (
        <CmsCard>
          <Empty
            image={Empty.PRESENTED_IMAGE_SIMPLE}
            description={
              q ? "Không tìm thấy khách hàng bị khóa phù hợp." : "Chưa có khách hàng nào trong danh sách đen."
            }
          />
        </CmsCard>
      ) : (
        <CmsDataTable
          label="Danh sách đen khách hàng"
          rows={items}
          columns={columns}
          rowKey="memberId"
          loading={resource.loading}
          scroll={{ x: 760 }}
        />
      )}

      {resource.data ? (
        <MerchantPagination
          page={pagination.page}
          limit={pagination.limit}
          totalItems={pagination.totalItems}
          onChange={(nextPage, nextLimit) => {
            setPage(nextPage);
            setLimit(nextLimit);
          }}
        />
      ) : null}

      <Modal
        open={addModalOpen}
        title="Thêm khách hàng vào danh sách đen"
        footer={null}
        onCancel={() => setAddModalOpen(false)}
        width={640}
        destroyOnHidden
      >
        <div className="grid gap-4 pt-2">
          <form onSubmit={handlePickerSearch} className="flex gap-2">
            <Input
              allowClear
              type="search"
              placeholder="Tìm khách hàng đang hoạt động theo tên, email, SĐT..."
              prefix={<MagnifyingGlass size={15} className="text-[#68776d]" />}
              value={pickerDraft}
              maxLength={191}
              onChange={(event) => setPickerDraft(event.target.value)}
            />
            <Button type="primary" htmlType="submit">
              Tìm
            </Button>
          </form>

          {activeCandidates.loading ? (
            <Skeleton active paragraph={{ rows: 3 }} />
          ) : !candidateItems.length ? (
            <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có khách hàng đang hoạt động phù hợp." />
          ) : (
            <div className="grid max-h-[360px] gap-2 overflow-y-auto">
              {candidateItems.map((candidate) => (
                <div
                  key={candidate.memberId}
                  className="flex items-center justify-between gap-3 rounded-lg border border-[#e5ebe4] px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-[#20392a]">
                      {candidate.name || candidate.email}
                    </div>
                    <div className="truncate text-xs text-[#68776d]">
                      {candidate.email}
                      {candidate.phone ? ` · ${candidate.phone}` : ""} · #{candidate.memberId}
                    </div>
                  </div>
                  <Button
                    danger
                    size="small"
                    icon={<LockSimple size={14} />}
                    onClick={() => {
                      setAddModalOpen(false);
                      setStatusTarget({
                        memberId: candidate.memberId,
                        name: candidate.name,
                        email: candidate.email,
                        accountStatus: candidate.accountStatus,
                      });
                    }}
                  >
                    Khóa
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>

      <CustomerStatusActionModal
        target={statusTarget}
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        onUpdated={() => {
          resource.reload();
        }}
      />
    </section>
  );
}
