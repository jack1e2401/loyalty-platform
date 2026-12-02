import { Input, Modal, Select } from "antd";
import type { BranchDto, RoleGroupDto, StaffMemberDto } from "../../../api/rbac-client";

export interface StaffFormState {
  email: string;
  name: string;
  phone: string;
  password: string;
  staffRole: "MANAGER" | "CASHIER";
  staffRoleGroupId: number | null;
  branchIds: number[];
  accountStatus: "ACTIVE" | "SUSPENDED";
}

interface StaffFormModalProps {
  open: boolean;
  editing: StaffMemberDto | null;
  form: StaffFormState;
  error?: string;
  roleGroups: RoleGroupDto[];
  branches: BranchDto[];
  onChange(updater: (prev: StaffFormState) => StaffFormState): void;
  onCancel(): void;
  onSubmit(): void;
}

export function StaffFormModal({
  open,
  editing,
  form,
  error,
  roleGroups,
  branches,
  onChange,
  onCancel,
  onSubmit,
}: StaffFormModalProps) {
  return (
    <Modal
      open={open}
      title={editing ? `Cập nhật nhân viên: ${editing.email}` : "Tạo tài khoản nhân viên"}
      onCancel={onCancel}
      onOk={onSubmit}
      okText={editing ? "Lưu thay đổi" : "Tạo tài khoản"}
      cancelText="Hủy"
    >
      <div className="space-y-3 pt-2">
        {!editing && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Email đăng nhập *</label>
            <Input
              value={form.email}
              onChange={(e) => onChange((prev) => ({ ...prev, email: e.target.value }))}
              placeholder="nhanvien@cuahang.vn"
            />
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Họ tên *</label>
            <Input value={form.name} onChange={(e) => onChange((prev) => ({ ...prev, name: e.target.value }))} />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Số điện thoại</label>
            <Input value={form.phone} onChange={(e) => onChange((prev) => ({ ...prev, phone: e.target.value }))} />
          </div>
        </div>
        {!editing && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Mật khẩu ban đầu (tối thiểu 8 ký tự) *</label>
            <Input.Password
              value={form.password}
              onChange={(e) => onChange((prev) => ({ ...prev, password: e.target.value }))}
            />
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Chức danh *</label>
            <Select
              className="w-full"
              value={form.staffRole}
              onChange={(staffRole: "MANAGER" | "CASHIER") => onChange((prev) => ({ ...prev, staffRole }))}
              options={[
                { value: "MANAGER", label: "Quản lý" },
                { value: "CASHIER", label: "Thu ngân" },
              ]}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Nhóm phân quyền *</label>
            <Select
              className="w-full"
              value={form.staffRoleGroupId ?? undefined}
              onChange={(staffRoleGroupId: number) => onChange((prev) => ({ ...prev, staffRoleGroupId }))}
              options={roleGroups.map((g) => ({ value: g.id, label: g.name }))}
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-gray-700">Chi nhánh công tác</label>
          <Select
            mode="multiple"
            className="w-full"
            placeholder="Chọn chi nhánh (tùy chọn)"
            value={form.branchIds}
            onChange={(branchIds: number[]) => onChange((prev) => ({ ...prev, branchIds }))}
            options={branches.map((b) => ({ value: b.id, label: `${b.name} (${b.code})` }))}
          />
        </div>
        {editing && (
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Trạng thái tài khoản</label>
            <Select
              className="w-full"
              value={form.accountStatus}
              onChange={(accountStatus: "ACTIVE" | "SUSPENDED") =>
                onChange((prev) => ({ ...prev, accountStatus }))
              }
              options={[
                { value: "ACTIVE", label: "Đang hoạt động" },
                { value: "SUSPENDED", label: "Tạm khóa tài khoản" },
              ]}
            />
          </div>
        )}
        {error && <p className="text-xs font-medium text-red-600">{error}</p>}
      </div>
    </Modal>
  );
}
