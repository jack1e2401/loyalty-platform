import { Link, Navigate, Outlet } from "react-router-dom";
import { ShieldWarning } from "@phosphor-icons/react";
import { useAuthSession, routeForRole } from "../../api/auth-session";
import type { BackendRole, BackendUserDto } from "../../api/contracts/auth";
import { Button } from "../../components/ui";

export function RequireRole({ role }: { role: BackendRole }) {
  const { user } = useAuthSession();
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== role) return <Navigate to={routeForRole(user.role)} replace />;
  return <Outlet />;
}

export function isMerchantOwner(user: BackendUserDto | null | undefined): boolean {
  if (!user || user.role !== "MERCHANT") return false;
  if (user.isOwner === true || user.staffRole === "OWNER") return true;
  // Backwards compatibility for sessions minted before RBAC payload existed
  return user.permissions === undefined && user.staffRole === undefined;
}

export function hasMerchantPermission(user: BackendUserDto | null | undefined, ...anyOf: string[]): boolean {
  if (!user || user.role !== "MERCHANT") return false;
  if (isMerchantOwner(user)) return true;
  if (anyOf.length === 0) return true;
  const granted = user.permissions ?? [];
  return anyOf.some((key) => granted.includes(key));
}

function ForbiddenView({ ownerOnly = false }: { ownerOnly?: boolean }) {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-[#e3e9e2] bg-white p-8 text-center shadow-sm">
      <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-[#fae7e3] text-[#a4473a]">
        <ShieldWarning size={26} weight="duotone" />
      </div>
      <h1 className="text-lg font-bold text-[#11231a]">Không có quyền truy cập</h1>
      <p className="mt-2 text-sm text-[#637468]">
        {ownerOnly
          ? "Chức năng này chỉ dành cho Chủ cửa hàng (Owner)."
          : "Tài khoản nhân viên của bạn chưa được cấp quyền truy cập phân hệ này. Vui lòng liên hệ Chủ cửa hàng để được cấp quyền."}
      </p>
      <div className="mt-6 flex justify-center">
        <Link to="/merchant/store">
          <Button type="button" variant="outline">
            Về trang thông tin cửa hàng
          </Button>
        </Link>
      </div>
    </div>
  );
}

export function RequireOwner() {
  const { user } = useAuthSession();
  if (!isMerchantOwner(user)) return <ForbiddenView ownerOnly />;
  return <Outlet />;
}

export function RequirePermission({ anyOf }: { anyOf: string[] }) {
  const { user } = useAuthSession();
  if (!hasMerchantPermission(user, ...anyOf)) return <ForbiddenView />;
  return <Outlet />;
}
