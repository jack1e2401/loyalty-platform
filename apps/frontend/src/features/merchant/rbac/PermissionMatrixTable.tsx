import { Checkbox } from "antd";
import type { PermissionColumn, PermissionMatrixRow } from "../../../api/rbac-client";

const COLUMNS: Array<{ key: PermissionColumn; label: string }> = [
  { key: "view", label: "Xem" },
  { key: "write", label: "Tạo / Sửa" },
  { key: "delete", label: "Xóa / Hủy" },
  { key: "approve", label: "Duyệt / Phát hành" },
];

interface PermissionMatrixTableProps {
  matrix: PermissionMatrixRow[];
  selectedPermissions: string[];
  onToggleKeys(keys: string[], checked: boolean): void;
}

export function PermissionMatrixTable({
  matrix,
  selectedPermissions,
  onToggleKeys,
}: PermissionMatrixTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border border-gray-200">
      <table className="w-full min-w-[600px] border-collapse text-sm">
        <thead>
          <tr className="border-b border-gray-200 bg-gray-50 text-left text-xs font-semibold text-gray-600">
            <th className="px-4 py-3">Phân hệ</th>
            {COLUMNS.map((col) => (
              <th key={col.key} className="px-3 py-3 text-center">
                {col.label}
              </th>
            ))}
            <th className="px-3 py-3 text-center">Tất cả</th>
          </tr>
        </thead>
        <tbody>
          {matrix.map((row) => {
            const rowKeys = Object.values(row.actions).flatMap((keys) => keys ?? []);
            const rowChecked = rowKeys.length > 0 && rowKeys.every((k) => selectedPermissions.includes(k));
            const rowIndeterminate = !rowChecked && rowKeys.some((k) => selectedPermissions.includes(k));

            return (
              <tr key={row.module} className="border-b border-gray-100 last:border-0 hover:bg-gray-50/60">
                <td className="px-4 py-2.5">
                  <div className="font-medium text-[#11231a]">{row.label}</div>
                  <div className="text-xs text-gray-500">{row.description}</div>
                </td>
                {COLUMNS.map((col) => {
                  const cellKeys = row.actions[col.key] ?? [];
                  if (cellKeys.length === 0) {
                    return (
                      <td key={col.key} className="px-3 py-2.5 text-center text-gray-300">
                        —
                      </td>
                    );
                  }
                  const checked = cellKeys.every((k) => selectedPermissions.includes(k));
                  return (
                    <td key={col.key} className="px-3 py-2.5 text-center">
                      <Checkbox
                        aria-label={`${row.label} - ${col.label}`}
                        checked={checked}
                        onChange={(e) => onToggleKeys(cellKeys, e.target.checked)}
                      />
                    </td>
                  );
                })}
                <td className="px-3 py-2.5 text-center">
                  <Checkbox
                    aria-label={`Tất cả ${row.label}`}
                    checked={rowChecked}
                    indeterminate={rowIndeterminate}
                    onChange={(e) => onToggleKeys(rowKeys, e.target.checked)}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
