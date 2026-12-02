import { useEffect, useState } from "react";
import { Alert, Modal, message } from "antd";
import { createAnalyticsClient } from "../../api/analytics-client";
import { useAuthSession } from "../../api/auth-session";
import { translateApiError } from "../../api/commerce/shared";

const analyticsApi = createAnalyticsClient(import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000");

export interface CustomerStatusTarget {
  memberId: number;
  name: string | null;
  email: string;
  accountStatus: string;
}

interface CustomerStatusActionModalProps {
  target: CustomerStatusTarget | null;
  open: boolean;
  onClose: () => void;
  onUpdated: () => void;
}

export function CustomerStatusActionModal({
  target,
  open,
  onClose,
  onUpdated,
}: CustomerStatusActionModalProps) {
  const { accessToken } = useAuthSession();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) setError(null);
  }, [open, target?.memberId]);

  if (!target) return null;

  const isSuspended = target.accountStatus === "SUSPENDED";
  const nextStatus: "ACTIVE" | "SUSPENDED" = isSuspended ? "ACTIVE" : "SUSPENDED";
  const displayName = target.name ? `${target.name} (${target.email})` : target.email;

  async function handleConfirm() {
    if (!accessToken || !target || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await analyticsApi.updateMerchantCustomerStatus(target.memberId, nextStatus, accessToken);
      message.success(
        nextStatus === "SUSPENDED"
          ? "Đã khóa tài khoản khách hàng."
          : "Đã mở khóa tài khoản khách hàng.",
      );
      onClose();
      onUpdated();
    } catch (err) {
      const code = err instanceof Error ? err.message : "UPDATE_FAILED";
      setError(translateApiError(code));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      title={isSuspended ? "Mở khóa tài khoản khách hàng" : "Khóa tài khoản khách hàng"}
      okText={isSuspended ? "Xác nhận mở khóa" : "Xác nhận khóa"}
      cancelText="Hủy"
      okButtonProps={{ danger: !isSuspended, loading: submitting }}
      cancelButtonProps={{ disabled: submitting }}
      onOk={() => void handleConfirm()}
      onCancel={onClose}
      destroyOnHidden
    >
      <div className="grid gap-3 pt-2 text-sm text-[#20392a]">
        <p className="m-0">
          Khách hàng: <strong>{displayName}</strong> (#{target.memberId})
        </p>
        <p className="m-0 text-[#55715a]">
          {isSuspended
            ? "Sau khi mở khóa, khách hàng có thể đăng nhập lại và tiếp tục mua hàng, tích điểm bình thường."
            : "Sau khi khóa, toàn bộ phiên đăng nhập hiện tại của khách hàng sẽ bị thu hồi và không thể đăng nhập hay đặt hàng mới."}
        </p>
        {error ? <Alert type="error" showIcon title={error} /> : null}
      </div>
    </Modal>
  );
}
