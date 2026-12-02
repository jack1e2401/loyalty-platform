import { useMemo, useState } from "react";
import { Button, Card, Input, Modal, Table, Tag, Typography, message } from "antd";
import type { ColumnsType } from "antd/es/table";
import { Plus, PencilSimple, Key } from "@phosphor-icons/react";
import { useAuthSession } from "../../../api/auth-session";
import { createRbacClient, translateRbacError, type StaffMemberDto } from "../../../api/rbac-client";
import { useResource } from "../../../api/useResource";
import { ConfirmActionDialog } from "../../../components/ui/ConfirmActionDialog";
import { ErrorState, LoadingState } from "../../../components/ui";
import { StaffFormModal, type StaffFormState } from "./StaffFormModal";

const rbacApi = createRbacClient();

export function MerchantStaffPage() {
  const { accessToken } = useAuthSession();
  const resource = useResource(async () => {
    const [staffRes, groupsRes, branchesRes] = await Promise.all([
      rbacApi.listStaff(accessToken),
      rbacApi.listRoleGroups(accessToken),
      rbacApi.listBranches(accessToken),
    ]);
    return {
      staff: staffRes.staff,
      roleGroups: groupsRes.roleGroups,
      branches: branchesRes.branches,
    };
  }, [accessToken]);

  const staff = resource.data?.staff ?? [];
  const roleGroups = resource.data?.roleGroups ?? [];
  const branches = resource.data?.branches ?? [];

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<StaffMemberDto | null>(null);
  const [form, setForm] = useState<StaffFormState>({
    email: "",
    name: "",
    phone: "",
    password: "",
    staffRole: "CASHIER",
    staffRoleGroupId: null,
    branchIds: [],
    accountStatus: "ACTIVE",
  });
  const [formError, setFormError] = useState<string>();
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);

  const [resetTarget, setResetTarget] = useState<StaffMemberDto | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [resetError, setResetError] = useState<string>();
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string>();

  function openCreate() {
    setEditing(null);
    setForm({
      email: "",
      name: "",
      phone: "",
      password: "",
      staffRole: "CASHIER",
      staffRoleGroupId: roleGroups[0]?.id ?? null,
      branchIds: [],
      accountStatus: "ACTIVE",
    });
    setFormError(undefined);
    setEditorOpen(true);
  }

  function openEdit(member: StaffMemberDto) {
    setEditing(member);
    setForm({
      email: member.email,
      name: member.name ?? "",
      phone: member.phone ?? "",
      password: "",
      staffRole: member.staffRole === "MANAGER" ? "MANAGER" : "CASHIER",
      staffRoleGroupId: member.staffRoleGroup?.id ?? roleGroups[0]?.id ?? null,
      branchIds: member.branches.map((b) => b.id),
      accountStatus: member.accountStatus === "SUSPENDED" ? "SUSPENDED" : "ACTIVE",
    });
    setFormError(undefined);
    setEditorOpen(true);
  }

  function validateAndConfirm() {
    if (!form.name.trim() || !form.staffRoleGroupId) {
      setFormError("Vui lòng nhập họ tên và chọn nhóm phân quyền.");
      return;
    }
    if (!editing && (!form.email.trim() || form.password.length < 8)) {
      setFormError("Vui lòng nhập email hợp lệ và mật khẩu tối thiểu 8 ký tự.");
      return;
    }
    setFormError(undefined);
    setActionError(undefined);
    setConfirmSaveOpen(true);
  }

  async function handleConfirmSave() {
    if (!form.staffRoleGroupId) return;
    setBusy(true);
    setActionError(undefined);
    try {
      if (editing) {
        await rbacApi.updateStaff(accessToken, editing.id, {
          name: form.name.trim(),
          phone: form.phone.trim() || null,
          staffRole: form.staffRole,
          staffRoleGroupId: form.staffRoleGroupId,
          branchIds: form.branchIds,
          accountStatus: form.accountStatus,
        });
        void message.success(`Đã cập nhật tài khoản ${editing.email}.`);
      } else {
        await rbacApi.createStaff(accessToken, {
          email: form.email.trim(),
          name: form.name.trim(),
          phone: form.phone.trim() || null,
          password: form.password,
          staffRole: form.staffRole,
          staffRoleGroupId: form.staffRoleGroupId,
          branchIds: form.branchIds,
        });
        void message.success(`Đã tạo tài khoản ${form.email.trim()}.`);
      }
      setConfirmSaveOpen(false);
      setEditorOpen(false);
      resource.reload();
    } catch (error) {
      setActionError(translateRbacError(error instanceof Error ? error.message : "SAVE_FAILED"));
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmResetPassword() {
    if (!resetTarget) return;
    setBusy(true);
    setActionError(undefined);
    try {
      await rbacApi.resetStaffPassword(accessToken, resetTarget.id, newPassword);
      void message.success(`Đã đổi mật khẩu cho ${resetTarget.email}.`);
      setConfirmResetOpen(false);
      setResetTarget(null);
      setNewPassword("");
    } catch (error) {
      setActionError(translateRbacError(error instanceof Error ? error.message : "RESET_FAILED"));
    } finally {
      setBusy(false);
    }
  }

  const columns = useMemo<ColumnsType<StaffMemberDto>>(
    () => [
      {
        title: "Tài khoản",
        key: "email",
        render: (_, record) => (
          <div>
            <div className="font-semibold text-[#11231a]">{record.name || record.email}</div>
            <div className="text-xs text-gray-500">{record.email}</div>
          </div>
        ),
      },
      {
        title: "Vai trò / Nhóm quyền",
        key: "role",
        render: (_, record) =>
          record.isOwner ? (
            <Tag color="gold">Chủ cửa hàng (Toàn quyền)</Tag>
          ) : (
            <div className="flex flex-wrap gap-1">
              <Tag color="blue">{record.staffRole === "MANAGER" ? "Quản lý" : "Thu ngân"}</Tag>
              {record.staffRoleGroup && <Tag>{record.staffRoleGroup.name}</Tag>}
            </div>
          ),
      },
      {
        title: "Chi nhánh",
        key: "branches",
        render: (_, record) =>
          record.isOwner ? (
            <span className="text-xs text-gray-500">Toàn cửa hàng</span>
          ) : record.branches.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {record.branches.map((branch) => (
                <Tag key={branch.id}>{branch.name}</Tag>
              ))}
            </div>
          ) : (
            <span className="text-xs text-gray-400">Chưa gán</span>
          ),
      },
      {
        title: "Trạng thái",
        dataIndex: "accountStatus",
        key: "accountStatus",
        render: (status: StaffMemberDto["accountStatus"]) =>
          status === "ACTIVE" ? <Tag color="green">Hoạt động</Tag> : <Tag color="red">Đã khóa</Tag>,
      },
      {
        title: "Thao tác",
        key: "actions",
        align: "right",
        render: (_, record) =>
          record.isOwner ? null : (
            <div className="flex justify-end gap-2">
              <Button size="small" icon={<PencilSimple size={14} />} onClick={() => openEdit(record)}>
                Sửa
              </Button>
              <Button
                size="small"
                icon={<Key size={14} />}
                onClick={() => {
                  setResetTarget(record);
                  setNewPassword("");
                  setResetError(undefined);
                }}
              >
                Đổi MK
              </Button>
            </div>
          ),
      },
    ],
    [roleGroups],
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
            Tài khoản nhân viên
          </Typography.Title>
          <Button type="primary" icon={<Plus size={16} />} onClick={openCreate}>
            Thêm nhân viên
          </Button>
        </div>

        <Table rowKey="id" columns={columns} dataSource={staff} pagination={false} />
      </Card>

      <StaffFormModal
        open={editorOpen}
        editing={editing}
        form={form}
        error={formError}
        roleGroups={roleGroups}
        branches={branches}
        onChange={setForm}
        onCancel={() => setEditorOpen(false)}
        onSubmit={validateAndConfirm}
      />

      <Modal
        open={resetTarget !== null}
        title={`Đặt lại mật khẩu: ${resetTarget?.email ?? ""}`}
        onCancel={() => setResetTarget(null)}
        onOk={() => {
          if (newPassword.length < 8) {
            setResetError("Mật khẩu mới phải có tối thiểu 8 ký tự.");
            return;
          }
          setResetError(undefined);
          setActionError(undefined);
          setConfirmResetOpen(true);
        }}
        okText="Tiếp tục"
        cancelText="Hủy"
      >
        <div className="space-y-3 pt-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Mật khẩu mới *</label>
            <Input.Password value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
          </div>
          {resetError && <p className="text-xs font-medium text-red-600">{resetError}</p>}
        </div>
      </Modal>

      <ConfirmActionDialog
        open={confirmSaveOpen}
        onOpenChange={setConfirmSaveOpen}
        title={editing ? "Xác nhận cập nhật nhân viên" : "Xác nhận tạo tài khoản nhân viên"}
        description={
          editing
            ? `Lưu thay đổi cho ${editing.email}?`
            : `Tạo tài khoản nhân viên cho ${form.email.trim()}?`
        }
        confirmLabel={editing ? "Cập nhật" : "Tạo tài khoản"}
        busy={busy}
        error={actionError}
        onConfirm={handleConfirmSave}
      />

      <ConfirmActionDialog
        open={confirmResetOpen}
        onOpenChange={setConfirmResetOpen}
        title="Xác nhận đặt lại mật khẩu"
        description={`Đổi mật khẩu cho ${resetTarget?.email ?? ""} và đăng xuất phiên hiện tại?`}
        confirmLabel="Đổi mật khẩu"
        destructive
        busy={busy}
        error={actionError}
        onConfirm={handleConfirmResetPassword}
      />
    </div>
  );
}
