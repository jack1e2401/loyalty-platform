import { Link } from "react-router-dom";
import {
  Buildings,
  CalendarCheck,
  Crown,
  Gear,
  ListDashes,
  Receipt,
  ShieldCheck,
  Storefront,
  Ticket,
  Trophy,
  UserGear,
} from "@phosphor-icons/react";
import { useAuthSession } from "../../api/auth-session";
import { hasMerchantPermission, isMerchantOwner } from "../auth/RequireRole";

interface SettingItem {
  id: string;
  icon: typeof Gear;
  title: string;
  description: string;
  to?: string;
  onClick?: () => void;
  highlighted?: boolean;
  anyOf?: string[];
  ownerOnly?: boolean;
}

export function MerchantSettingsGrid({
  onSelectSection,
}: {
  onSelectSection?: (id: string) => void;
}) {
  const { user } = useAuthSession();
  const items: SettingItem[] = [
    {
      id: "branches",
      icon: Buildings,
      title: "Địa điểm & Chi nhánh",
      description: "Quản lý danh sách chi nhánh và thông tin điểm bán",
      to: "/merchant/settings/branches",
      anyOf: ["branches.view", "branches.write"],
    },
    {
      id: "role-groups",
      icon: ShieldCheck,
      title: "Nhóm phân quyền",
      description: "Thiết lập quyền thao tác theo từng nhóm nhân viên",
      to: "/merchant/settings/role-groups",
      ownerOnly: true,
    },
    {
      id: "staff",
      icon: UserGear,
      title: "Tài khoản nhân viên",
      description: "Quản lý tài khoản, nhóm quyền và chi nhánh làm việc",
      to: "/merchant/settings/staff",
      ownerOnly: true,
    },
    {
      id: "general",
      icon: Gear,
      title: "Cấu hình chung",
      description: "Cấu hình thông tin chung cửa hàng của bạn",
      onClick: () => onSelectSection?.("general"),
    },
    {
      id: "storefront",
      icon: Storefront,
      title: "Giao diện gian hàng",
      description: "Quản lý banner, thứ tự hiển thị và sản phẩm nổi bật",
      to: "/merchant/storefront",
      anyOf: ["storefront.view", "storefront.write"],
    },
    {
      id: "categories",
      icon: ListDashes,
      title: "Cấu hình danh mục",
      description: "Quản lý phân loại danh mục sản phẩm",
      to: "/merchant/categories",
      anyOf: ["catalog.view", "catalog.write"],
    },
    {
      id: "loyalty",
      icon: Crown,
      title: "Chương trình Loyalty",
      description: "Cấu hình tỷ lệ quy đổi điểm và các hạng thành viên",
      to: "/merchant/loyalty/config",
      anyOf: ["loyalty.view", "loyalty.write", "loyalty.publish"],
    },
    {
      id: "vouchers",
      icon: Ticket,
      title: "Voucher & Khuyến mãi",
      description: "Quản lý mã giảm giá và quà tặng đổi điểm",
      to: "/merchant/vouchers",
      anyOf: ["vouchers.view", "vouchers.write"],
    },
    {
      id: "orders",
      icon: Receipt,
      title: "Đơn hàng & Giao dịch",
      description: "Theo dõi đơn mua hàng và hàng đợi đổi thưởng",
      to: "/merchant/orders",
      anyOf: ["orders.view"],
    },
    {
      id: "challenges",
      icon: Trophy,
      title: "Nhiệm vụ & Gamification",
      description: "Cung cấp nhiệm vụ tích điểm và cột mốc nhận thưởng",
      to: "/merchant/challenges",
      anyOf: ["engagement.view", "engagement.write"],
    },
    {
      id: "events",
      icon: CalendarCheck,
      title: "Sự kiện",
      description: "Quản lý lịch sự kiện và workshop trải nghiệm",
      to: "/merchant/events",
      anyOf: ["storefront.view", "storefront.write"],
    },
  ].filter((item) => {
    if (item.ownerOnly) return isMerchantOwner(user);
    if (item.anyOf && item.anyOf.length > 0) return hasMerchantPermission(user, ...item.anyOf);
    return true;
  });

  return (
    <section aria-labelledby="settings-hub-heading" className="mb-8 rounded-2xl border border-[#e3e9e2] bg-white p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] sm:p-7">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
        <div>
          <h2 id="settings-hub-heading" className="text-base font-bold text-[#11231a]">
            Cấu hình hệ thống
          </h2>
          <p className="mt-0.5 text-xs text-gray-500">
            Quản trị toàn diện hoạt động kinh doanh, địa điểm và chương trình khách hàng thân thiết
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => {
          const Icon = item.icon;
          const content = (
            <div
              className={`flex items-start gap-4 rounded-xl p-3 transition ${
                item.highlighted
                  ? "border border-red-500/80 bg-red-50/20 shadow-xs"
                  : "border border-transparent hover:border-gray-200/60 hover:bg-gray-50/80"
              }`}
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-gray-200/70 bg-gray-50 text-gray-700 shadow-2xs">
                <Icon size={20} weight="regular" />
              </span>
              <div className="min-w-0 flex-1">
                <span className="block text-[14px] font-semibold text-[#11231a] leading-tight">
                  {item.title}
                </span>
                <span className="mt-1 block text-[12px] leading-relaxed text-gray-500 line-clamp-2">
                  {item.description}
                </span>
              </div>
            </div>
          );

          if (item.to) {
            return (
              <Link key={item.id} to={item.to} className="block group">
                {content}
              </Link>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className="block w-full text-left group"
            >
              {content}
            </button>
          );
        })}
      </div>
    </section>
  );
}
