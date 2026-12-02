import { useMemo, useState } from "react";
import { Button, Card, Input, Modal, Select, Table, Tag, Typography, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import { Plus, PencilSimple } from "@phosphor-icons/react";
import { useAuthSession } from "../../../api/auth-session";
import { createRbacClient, translateRbacError, type BranchDto, type BranchStatus } from "../../../api/rbac-client";
import { useResource } from "../../../api/useResource";
import { ConfirmActionDialog } from "../../../components/ui/ConfirmActionDialog";
import { ErrorState, LoadingState } from "../../../components/ui";
import { hasMerchantPermission } from "../../auth/RequireRole";

const rbacApi = createRbacClient();

interface BranchFormState {
  name: string;
  code: string;
  address: string;
  phone: string;
  status: BranchStatus;
}

const emptyForm: BranchFormState = {
  name: "",
  code: "",
  address: "",
  phone: "",
  status: "ACTIVE",
};

export function MerchantBranchesPage() {
  const { accessToken, user } = useAuthSession();
  const canWrite = hasMerchantPermission(user, "branches.write");
  const resource = useResource(() => rbacApi.listBranches(accessToken), [accessToken]);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<BranchDto | null>(null);
  const [form, setForm] = useState<BranchFormState>(emptyForm);
  const [formError, setFormError] = useState<string>();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>();

  function openCreate() {
    setEditing(null);
    setForm(emptyForm);
    setFormError(undefined);
    setEditorOpen(true);
  }

  function openEdit(branch: BranchDto) {
    setEditing(branch);
    setForm({
      name: branch.name,
      code: branch.code,
      address: branch.address,
      phone: branch.phone ?? "",
      status: branch.status,
    });
    setFormError(undefined);
    setEditorOpen(true);
  }

  function requestSave() {
    if (!form.name.trim() || !form.code.trim() || !form.address.trim()) {
      setFormError("Vui lòng nhập đầy đủ tên, mã và địa chỉ chi nhánh.");
      return;
    }
    setFormError(undefined);
    setSaveError(undefined);
    setConfirmOpen(true);
  }

  async function handleConfirmSave() {
    setSaving(true);
    setSaveError(undefined);
    try {
      if (editing) {
        await rbacApi.updateBranch(accessToken, editing.id, {
          name: form.name.trim(),
          code: form.code.trim().toUpperCase(),
          address: form.address.trim(),
          phone: form.phone.trim() || null,
          status: form.status,
        });
      } else {
        await rbacApi.createBranch(accessToken, {
          name: form.name.trim(),
          code: form.code.trim().toUpperCase(),
          address: form.address.trim(),
          phone: form.phone.trim() || null,
          status: form.status,
        });
      }
      setConfirmOpen(false);
      setEditorOpen(false);
      void message.success(editing ? "Đã cập nhật chi nhánh." : "Đã tạo chi nhánh mới.");
      resource.reload();
    } catch (error) {
      setSaveError(translateRbacError(error instanceof Error ? error.message : "SAVE_FAILED"));
    } finally {
      setSaving(false);
    }
  }

  const columns = useMemo<ColumnsType<BranchDto>>(
    () => [
      {
        title: "Chi nhánh",
        key: "name",
        render: (_, record) => (
          <div>
            <div className="font-semibold text-[#11231a]">{record.name}</div>
            <div className="text-xs text-gray-500">Mã: {record.code}</div>
          </div>
        ),
      },
      { title: "Địa chỉ", dataIndex: "address", key: "address" },
      {
        title: "Số điện thoại",
        dataIndex: "phone",
        key: "phone",
        render: (phone: string | null) => phone || <span className="text-gray-400">Chưa cập nhật</span>,
      },
      {
        title: "Nhân sự",
        dataIndex: "staffCount",
        key: "staffCount",
        align: "center",
        render: (count: number) => <span className="tabular-nums font-medium">{count}</span>,
      },
      {
        title: "Trạng thái",
        dataIndex: "status",
        key: "status",
        render: (status: BranchStatus) =>
          status === "ACTIVE" ? <Tag color="green">Đang hoạt động</Tag> : <Tag>Ngưng hoạt động</Tag>,
      },
      ...(canWrite
        ? [
            {
              title: "Thao tác",
              key: "actions",
              align: "right" as const,
              render: (_: unknown, record: BranchDto) => (
                <Button size="small" icon={<PencilSimple size={14} />} onClick={() => openEdit(record)}>
                  Sửa
                </Button>
              ),
            },
          ]
        : []),
    ],
    [canWrite],
  );

  if (resource.loading && !resource.data) return <LoadingState cards={2} />;
  if (resource.error || !resource.data) {
    return <ErrorState message={translateRbacError(resource.error ?? "LOAD_FAILED")} retry={resource.reload} />;
  }

  return (
    <div className="space-y-4">
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Typography.Title level={4} style={{ margin: 0 }}>
            Địa điểm & Chi nhánh
          </Typography.Title>
          {canWrite && (
            <Button type="primary" icon={<Plus size={16} />} onClick={openCreate}>
              Thêm chi nhánh
            </Button>
          )}
        </div>

        <Table
          rowKey="id"
          columns={columns}
          dataSource={resource.data.branches}
          pagination={false}
          locale={{ emptyText: "Chưa có chi nhánh nào. Bấm 'Thêm chi nhánh' để tạo điểm bán đầu tiên." }}
        />
      </Card>

      <Modal
        open={editorOpen}
        title={editing ? `Cập nhật chi nhánh ${editing.name}` : "Thêm chi nhánh mới"}
        onCancel={() => setEditorOpen(false)}
        onOk={requestSave}
        okText={editing ? "Lưu thay đổi" : "Tạo chi nhánh"}
        cancelText="Hủy"
      >
        <div className="space-y-3 pt-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Tên chi nhánh *</label>
            <Input
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="VD: Chi nhánh Quận 1"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Mã chi nhánh *</label>
              <Input
                value={form.code}
                onChange={(e) => setForm((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))}
                placeholder="VD: CN-Q1"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-gray-700">Số điện thoại</label>
              <Input
                value={form.phone}
                onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                placeholder="VD: 0901234567"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Địa chỉ *</label>
            <Input
              value={form.address}
              onChange={(e) => setForm((prev) => ({ ...prev, address: e.target.value }))}
              placeholder="Số nhà, đường, quận/huyện, thành phố"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Trạng thái</label>
            <Select
              className="w-full"
              value={form.status}
              onChange={(status: BranchStatus) => setForm((prev) => ({ ...prev, status }))}
              options={[
                { value: "ACTIVE", label: "Đang hoạt động" },
                { value: "INACTIVE", label: "Ngưng hoạt động" },
              ]}
            />
          </div>
          {formError && <p className="text-xs font-medium text-red-600">{formError}</p>}
        </div>
      </Modal>

      <ConfirmActionDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={editing ? "Xác nhận cập nhật chi nhánh" : "Xác nhận tạo chi nhánh"}
        description={
          editing
            ? `Lưu thay đổi cho chi nhánh "${form.name.trim()}" (${form.code.trim()})?`
            : `Tạo mới chi nhánh "${form.name.trim()}" với mã ${form.code.trim()}?`
        }
        confirmLabel={editing ? "Cập nhật" : "Tạo mới"}
        busy={saving}
        error={saveError}
        onConfirm={handleConfirmSave}
      />
    </div>
  );
}
