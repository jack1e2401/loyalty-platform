import { useEffect, useMemo, useState } from "react";
import { Button, Card, Input, Modal, Tag, Typography, message } from "antd";
import { Plus, Trash, CheckSquare } from "@phosphor-icons/react";
import { useAuthSession } from "../../../api/auth-session";
import {
  createRbacClient,
  translateRbacError,
  type PermissionMatrixRow,
  type RoleGroupDto,
} from "../../../api/rbac-client";
import { useResource } from "../../../api/useResource";
import { ConfirmActionDialog } from "../../../components/ui/ConfirmActionDialog";
import { ErrorState, LoadingState } from "../../../components/ui";
import { PermissionMatrixTable } from "./PermissionMatrixTable";

const rbacApi = createRbacClient();

export function MerchantRoleGroupsPage() {
  const { accessToken } = useAuthSession();
  const resource = useResource(async () => {
    const [matrixRes, groupsRes] = await Promise.all([
      rbacApi.getPermissionMatrix(accessToken),
      rbacApi.listRoleGroups(accessToken),
    ]);
    return { matrix: matrixRes.matrix, roleGroups: groupsRes.roleGroups };
  }, [accessToken]);

  const roleGroups = resource.data?.roleGroups ?? [];
  const matrix: PermissionMatrixRow[] = resource.data?.matrix ?? [];

  const [selectedGroupId, setSelectedGroupId] = useState<number | null>(null);
  const selectedGroup = useMemo(
    () => roleGroups.find((g) => g.id === selectedGroupId) ?? roleGroups[0] ?? null,
    [roleGroups, selectedGroupId],
  );

  const [draftName, setDraftName] = useState("");
  const [draftDescription, setDraftDescription] = useState("");
  const [draftPermissions, setDraftPermissions] = useState<string[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newError, setNewError] = useState<string>();

  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [confirmCreateOpen, setConfirmCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RoleGroupDto | null>(null);
  const [pendingSwitchGroup, setPendingSwitchGroup] = useState<RoleGroupDto | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string>();

  useEffect(() => {
    if (!selectedGroup) return;
    setSelectedGroupId(selectedGroup.id);
    setDraftName(selectedGroup.name);
    setDraftDescription(selectedGroup.description ?? "");
    setDraftPermissions(selectedGroup.permissions);
  }, [selectedGroup]);

  const allKeys = useMemo(
    () => matrix.flatMap((row) => Object.values(row.actions).flatMap((keys) => keys ?? [])),
    [matrix],
  );

  const isDirty = useMemo(() => {
    if (!selectedGroup) return false;
    if (draftName.trim() !== selectedGroup.name) return true;
    if ((draftDescription.trim() || "") !== (selectedGroup.description ?? "")) return true;
    if (draftPermissions.length !== selectedGroup.permissions.length) return true;
    const currentSet = new Set(selectedGroup.permissions);
    return draftPermissions.some((key) => !currentSet.has(key));
  }, [selectedGroup, draftName, draftDescription, draftPermissions]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent("loyalty-config-dirty", { detail: isDirty }));
    return () => {
      window.dispatchEvent(new CustomEvent("loyalty-config-dirty", { detail: false }));
    };
  }, [isDirty]);

  function handleSelectGroup(group: RoleGroupDto) {
    if (group.id === selectedGroup?.id) return;
    if (isDirty) {
      setPendingSwitchGroup(group);
      return;
    }
    setSelectedGroupId(group.id);
  }

  function toggleKeys(keys: string[], checked: boolean) {
    setDraftPermissions((prev) => {
      const next = new Set(prev);
      for (const k of keys) {
        if (checked) next.add(k);
        else next.delete(k);
      }
      return Array.from(next);
    });
  }

  async function handleConfirmSave() {
    if (!selectedGroup) return;
    setBusy(true);
    setActionError(undefined);
    try {
      await rbacApi.updateRoleGroup(accessToken, selectedGroup.id, {
        name: draftName.trim(),
        description: draftDescription.trim() || null,
        permissions: draftPermissions,
      });
      setConfirmSaveOpen(false);
      void message.success(`Đã lưu phân quyền cho nhóm "${draftName.trim()}".`);
      resource.reload();
    } catch (error) {
      setActionError(translateRbacError(error instanceof Error ? error.message : "SAVE_FAILED"));
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmCreate() {
    setBusy(true);
    setActionError(undefined);
    try {
      const res = await rbacApi.createRoleGroup(accessToken, {
        name: newName.trim(),
        description: newDescription.trim() || null,
        permissions: [],
      });
      setConfirmCreateOpen(false);
      setCreateOpen(false);
      setNewName("");
      setNewDescription("");
      setSelectedGroupId(res.roleGroup.id);
      void message.success(`Đã tạo nhóm "${res.roleGroup.name}".`);
      resource.reload();
    } catch (error) {
      setActionError(translateRbacError(error instanceof Error ? error.message : "CREATE_FAILED"));
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setBusy(true);
    setActionError(undefined);
    try {
      await rbacApi.deleteRoleGroup(accessToken, deleteTarget.id);
      void message.success(`Đã xóa nhóm "${deleteTarget.name}".`);
      setDeleteTarget(null);
      setSelectedGroupId(null);
      resource.reload();
    } catch (error) {
      setActionError(translateRbacError(error instanceof Error ? error.message : "DELETE_FAILED"));
    } finally {
      setBusy(false);
    }
  }

  if (resource.loading && !resource.data) return <LoadingState cards={2} />;
  if (resource.error || !resource.data) {
    return <ErrorState message={translateRbacError(resource.error ?? "LOAD_FAILED")} retry={resource.reload} />;
  }

  const allChecked = allKeys.length > 0 && allKeys.every((k) => draftPermissions.includes(k));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Typography.Title level={4} style={{ margin: 0 }}>
          Nhóm phân quyền
        </Typography.Title>
        <Button
          type="primary"
          icon={<Plus size={16} />}
          onClick={() => {
            setNewError(undefined);
            setCreateOpen(true);
          }}
        >
          Tạo nhóm mới
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-4" title="Danh sách nhóm">
          <div className="space-y-2">
            {roleGroups.map((group) => {
              const active = group.id === selectedGroup?.id;
              return (
                <div
                  key={group.id}
                  onClick={() => handleSelectGroup(group)}
                  className={`cursor-pointer rounded-xl border p-3 transition ${
                    active ? "border-[#24452f] bg-[#edf4e9]" : "border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[#11231a]">{group.name}</div>
                      {group.description && <div className="mt-0.5 text-xs text-gray-500">{group.description}</div>}
                    </div>
                    {group.staffCount === 0 && (
                      <Button
                        size="small"
                        type="text"
                        danger
                        aria-label={`Xóa nhóm ${group.name}`}
                        icon={<Trash size={14} />}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActionError(undefined);
                          setDeleteTarget(group);
                        }}
                      />
                    )}
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <Tag>{group.permissions.length} quyền</Tag>
                    <Tag color="blue">{group.staffCount} nhân viên</Tag>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card
          className="lg:col-span-8"
          title={
            selectedGroup ? (
              <span className="flex items-center gap-2">
                <span>Phân quyền: {selectedGroup.name}</span>
                {isDirty && <Tag color="orange">Chưa lưu</Tag>}
              </span>
            ) : (
              "Chọn nhóm quyền"
            )
          }
          extra={
            selectedGroup && (
              <div className="flex items-center gap-2">
                <Button
                  size="small"
                  icon={<CheckSquare size={14} />}
                  onClick={() => setDraftPermissions(allChecked ? [] : [...allKeys])}
                >
                  {allChecked ? "Bỏ chọn tất cả" : "Chọn tất cả"}
                </Button>
                <Button
                  type="primary"
                  size="small"
                  disabled={!draftName.trim() || !isDirty}
                  onClick={() => {
                    setActionError(undefined);
                    setConfirmSaveOpen(true);
                  }}
                >
                  Lưu phân quyền
                </Button>
              </div>
            )
          }
        >
          {selectedGroup && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">Tên nhóm *</label>
                  <Input value={draftName} onChange={(e) => setDraftName(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-gray-700">Mô tả</label>
                  <Input value={draftDescription} onChange={(e) => setDraftDescription(e.target.value)} />
                </div>
              </div>

              <PermissionMatrixTable
                matrix={matrix}
                selectedPermissions={draftPermissions}
                onToggleKeys={toggleKeys}
              />
            </div>
          )}
        </Card>
      </div>

      <Modal
        open={createOpen}
        title="Tạo nhóm phân quyền mới"
        onCancel={() => setCreateOpen(false)}
        onOk={() => {
          if (!newName.trim()) {
            setNewError("Vui lòng nhập tên nhóm phân quyền.");
            return;
          }
          setNewError(undefined);
          setActionError(undefined);
          setConfirmCreateOpen(true);
        }}
        okText="Tiếp tục"
        cancelText="Hủy"
      >
        <div className="space-y-3 pt-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Tên nhóm *</label>
            <Input
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="VD: Chăm sóc khách hàng"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">Mô tả</label>
            <Input value={newDescription} onChange={(e) => setNewDescription(e.target.value)} />
          </div>
          {newError && <p className="text-xs font-medium text-red-600">{newError}</p>}
        </div>
      </Modal>

      <ConfirmActionDialog
        open={confirmSaveOpen}
        onOpenChange={setConfirmSaveOpen}
        title="Xác nhận lưu phân quyền"
        description={`Áp dụng ${draftPermissions.length} quyền cho nhóm "${draftName.trim()}"? Thay đổi có hiệu lực ngay với nhân viên thuộc nhóm này.`}
        confirmLabel="Lưu phân quyền"
        busy={busy}
        error={actionError}
        onConfirm={handleConfirmSave}
      />

      <ConfirmActionDialog
        open={confirmCreateOpen}
        onOpenChange={setConfirmCreateOpen}
        title="Xác nhận tạo nhóm phân quyền"
        description={`Tạo nhóm "${newName.trim()}"?`}
        confirmLabel="Tạo nhóm"
        busy={busy}
        error={actionError}
        onConfirm={handleConfirmCreate}
      />

      <ConfirmActionDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Xác nhận xóa nhóm phân quyền"
        description={`Xóa vĩnh viễn nhóm "${deleteTarget?.name ?? ""}"?`}
        confirmLabel="Xóa nhóm"
        destructive
        busy={busy}
        error={actionError}
        onConfirm={handleConfirmDelete}
      />

      <ConfirmActionDialog
        open={pendingSwitchGroup !== null}
        onOpenChange={(open) => !open && setPendingSwitchGroup(null)}
        title="Thay đổi chưa được lưu"
        description={`Các thay đổi vừa cập nhật cho nhóm "${selectedGroup?.name ?? ""}" chưa được lưu. Chuyển sang nhóm "${pendingSwitchGroup?.name ?? ""}" sẽ hủy các thay đổi này.`}
        confirmLabel="Bỏ thay đổi & chuyển"
        destructive
        onConfirm={() => {
          if (pendingSwitchGroup) {
            setSelectedGroupId(pendingSwitchGroup.id);
          }
          setPendingSwitchGroup(null);
        }}
      />
    </div>
  );
}
