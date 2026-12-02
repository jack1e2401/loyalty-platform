import { useEffect, useLayoutEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  CaretDown,
  Crown,
  Gauge,
  Gear,
  List,
  Megaphone,
  Package,
  Receipt,
  SignOut,
  Storefront,
  UsersThree,
  X,
} from "@phosphor-icons/react";
import { useAuthSession } from "../api/auth-session";
import { createCommerceClient } from "../api/commerce-http";
import { useResource } from "../api/useResource";
import { ErrorState, LoadingState } from "../components/ui";
import { cn } from "../lib/utils";
import { Breadcrumb, message, type BreadcrumbProps } from "antd";
import { MerchantCmsProvider } from "../features/merchant/cms";
import { HikariLogo } from "../components/brand/HikariLogo";
import { hasMerchantPermission, isMerchantOwner } from "../features/auth/RequireRole";

const commerce = createCommerceClient(import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000");

interface MerchantNavLink {
  to: string;
  label: string;
  anyOf?: string[];
  ownerOnly?: boolean;
}

interface MerchantNavGroup {
  label: string;
  icon: typeof Gauge;
  links: MerchantNavLink[];
}

const merchantGroups: MerchantNavGroup[] = [
  {
    label: "Vận hành",
    icon: Gauge,
    links: [
      { to: "/merchant", label: "Tổng quan", anyOf: ["analytics.view"] },
      { to: "/merchant/analytics", label: "Phân tích & Báo cáo", anyOf: ["analytics.view"] },
    ],
  },
  {
    label: "Loyalty",
    icon: Crown,
    links: [
      { to: "/merchant/loyalty/history", label: "Chính sách điểm & Hạng", anyOf: ["loyalty.view", "loyalty.write", "loyalty.publish"] },
      { to: "/merchant/loyalty/config?mode=edit", label: "Cấu hình chính sách", anyOf: ["loyalty.write", "loyalty.publish"] },
      { to: "/merchant/loyalty/members", label: "Điểm của thành viên", anyOf: ["loyalty.view", "customers.view"] },
      { to: "/merchant/loyalty/transactions", label: "Lịch sử giao dịch điểm", anyOf: ["loyalty.view", "customers.view"] },
      { to: "/merchant/vouchers", label: "Voucher & Quà tặng", anyOf: ["vouchers.view", "vouchers.write"] },
      { to: "/merchant/orders?tab=rewards", label: "Hàng đợi trao quà", anyOf: ["orders.view", "orders.fulfill_reward"] },
    ],
  },
  {
    label: "Marketing",
    icon: Megaphone,
    links: [
      { to: "/merchant/challenges", label: "Nhiệm vụ & Điểm danh", anyOf: ["engagement.view", "engagement.write"] },
      { to: "/merchant/gamification", label: "Minigame", anyOf: ["engagement.view", "engagement.write"] },
      { to: "/merchant/events", label: "Sự kiện", anyOf: ["storefront.view", "storefront.write"] },
    ],
  },
  {
    label: "Khách hàng",
    icon: UsersThree,
    links: [
      { to: "/merchant/customers", label: "Danh sách khách hàng", anyOf: ["customers.view", "customers.manage"] },
      { to: "/merchant/customers/blacklist", label: "Danh sách đen", anyOf: ["customers.view", "customers.manage"] },
    ],
  },
  {
    label: "Đơn hàng & Hoàn tiền",
    icon: Receipt,
    links: [
      { to: "/merchant/orders", label: "Đơn hàng", anyOf: ["orders.view"] },
      { to: "/merchant/refund-requests", label: "Hoàn tiền", anyOf: ["refunds.view", "refunds.review"] },
    ],
  },
  {
    label: "Sản phẩm",
    icon: Package,
    links: [
      { to: "/merchant/products", label: "Sản phẩm", anyOf: ["catalog.view", "catalog.write"] },
      { to: "/merchant/categories", label: "Danh mục", anyOf: ["catalog.view", "catalog.write"] },
    ],
  },
  {
    label: "Cửa hàng",
    icon: Storefront,
    links: [
      { to: "/merchant/store", label: "Thông tin cửa hàng" },
      { to: "/merchant/storefront", label: "Giao diện cửa hàng", anyOf: ["storefront.view", "storefront.write"] },
      { to: "/merchant/settings", label: "Cài đặt hệ thống" },
      { to: "/merchant/settings/branches", label: "Chi nhánh", anyOf: ["branches.view", "branches.write"] },
      { to: "/merchant/settings/role-groups", label: "Nhóm phân quyền", ownerOnly: true },
      { to: "/merchant/settings/staff", label: "Tài khoản nhân viên", ownerOnly: true },
    ],
  },
];

export function BackendConsoleLayout() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [loyaltyConfigDirty, setLoyaltyConfigDirty] = useState(false);
  const { user, logout } = useAuthSession();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const updateDirty = (event: Event) => setLoyaltyConfigDirty(Boolean((event as CustomEvent<boolean>).detail));
    window.addEventListener("loyalty-config-dirty", updateDirty);
    return () => window.removeEventListener("loyalty-config-dirty", updateDirty);
  }, []);

  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      merchantGroups.map((group) => [
        group.label,
        group.label === "Loyalty" ||
          group.label === "Marketing" ||
          group.links.some(
            ({ to }) => {
              const basePath = to.split("?")[0];
              return (
                location.pathname === basePath ||
                (basePath !== "/merchant" && location.pathname.startsWith(`${basePath}/`))
              );
            },
          ) ||
          (group.label === "Loyalty" && location.pathname.startsWith("/merchant/loyalty/")) ||
          (group.label === "Marketing" &&
            (location.pathname.startsWith("/merchant/challenges") ||
              location.pathname.startsWith("/merchant/events") ||
              location.pathname.startsWith("/merchant/gamification"))),
      ]),
    ),
  );

  useEffect(() => {
    const active = merchantGroups.find(
      (group) =>
        group.links.some(
          ({ to }) => {
            const basePath = to.split("?")[0];
            if (to === "/merchant/orders?tab=rewards") {
              return location.pathname === "/merchant/orders" && location.search.includes("tab=rewards");
            }
            if (to === "/merchant/orders") {
              return location.pathname === "/merchant/orders" && !location.search.includes("tab=rewards");
            }
            return (
              location.pathname === basePath ||
              (basePath !== "/merchant" && location.pathname.startsWith(`${basePath}/`))
            );
          },
        ) ||
        (group.label === "Loyalty" && location.pathname.startsWith("/merchant/loyalty/")) ||
        (group.label === "Marketing" &&
          (location.pathname.startsWith("/merchant/challenges") ||
            location.pathname.startsWith("/merchant/events") ||
            location.pathname.startsWith("/merchant/gamification"))),
    );
    if (active) setExpandedGroups((current) => ({ ...current, [active.label]: true }));
  }, [location.pathname, location.search]);

  useLayoutEffect(() => {
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [location.pathname]);

  const routeLabels = merchantGroups.flatMap((group) => group.links);
  const loyaltyQuery = new URLSearchParams(location.search);
  const loyaltyMode = loyaltyQuery.get("mode");
  const loyaltyVersion = loyaltyQuery.get("version");
  const challengePageTitle =
    location.pathname === "/merchant/challenges/new"
      ? "Tạo nhiệm vụ"
      : /^\/merchant\/challenges\/\d+\/edit\/?$/.test(location.pathname)
        ? "Chỉnh sửa nhiệm vụ"
        : /^\/merchant\/challenges\/\d+\/?$/.test(location.pathname)
          ? "Chi tiết nhiệm vụ"
          : undefined;
  const loyaltyEditorTitle =
    location.pathname === "/merchant/loyalty/config"
      ? loyaltyMode === "new"
        ? "Tạo chính sách mới"
        : loyaltyMode === "edit"
          ? `Chỉnh sửa chính sách hiện tại${/^\d+$/.test(loyaltyVersion ?? "") ? ` · v${loyaltyVersion}` : ""}`
          : undefined
      : undefined;
  const pageTitle =
    location.pathname === "/merchant/settings"
      ? "Cấu hình hệ thống"
      : loyaltyEditorTitle ??
        (location.pathname.split("/").filter(Boolean).length > 1
          ? (location.pathname.startsWith("/merchant/inventory/") ? "Tồn kho" : undefined) ??
            challengePageTitle ??
            (routeLabels.find(({ to }) => to !== "/merchant" && location.pathname === to) ??
              routeLabels.find(
                ({ to }) => to !== "/merchant" && location.pathname.startsWith(`${to}/`),
              ))?.label ??
            "Cửa hàng"
          : "Tổng quan");
  const breadcrumbs = merchantBreadcrumbItems(location.pathname, location.search, pageTitle);

  return (
    <MerchantCmsProvider enabled>
      <div className="min-h-dvh min-w-0 overflow-x-clip bg-[#f0f2f5] lg:pl-64">
        {menuOpen && (
          <button
            aria-label="Đóng menu"
            className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs lg:hidden"
            onClick={() => setMenuOpen(false)}
          />
        )}
        <aside
          className={cn(
            "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#11231a] text-white shadow-2xl transition-transform duration-200 lg:translate-x-0 lg:shadow-none",
            menuOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          {/* Top Brand Logo */}
          <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/[0.08] px-5">
            <Link to="/merchant" className="transition hover:opacity-90">
              <HikariLogo theme="dark" size={32} />
            </Link>
            <button
              aria-label="Đóng menu"
              className="grid size-8 place-items-center rounded-lg text-white/70 transition hover:bg-white/10 hover:text-white lg:hidden"
              onClick={() => setMenuOpen(false)}
            >
              <X size={18} />
            </button>
          </div>

          {/* Navigation Groups */}
          <nav
            aria-label="Điều hướng chính"
            className="merchant-sidebar-scroll flex-1 space-y-1 overflow-y-auto px-3 py-3"
          >
            {merchantGroups.map((group, index) => {
              const visibleLinks = group.links.filter((item) => {
                if (item.ownerOnly) return isMerchantOwner(user);
                if (item.anyOf && item.anyOf.length > 0) return hasMerchantPermission(user, ...item.anyOf);
                return true;
              });
              if (visibleLinks.length === 0) return null;

              const GroupIcon = group.icon;
              const groupId = `merchant-nav-group-${index}`;
              const isExpanded = expandedGroups[group.label] ?? false;

              return (
                <section key={group.label} className="space-y-0.5">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    aria-controls={groupId}
                    onClick={() =>
                      setExpandedGroups((current) => ({
                        ...current,
                        [group.label]: !current[group.label],
                      }))
                    }
                    className="flex h-10 w-full items-center justify-between rounded-lg px-3 text-left text-[13.5px] font-medium text-white/75 transition duration-150 hover:bg-white/[0.06] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c7ec9f]"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <GroupIcon size={18} weight="regular" className="shrink-0 text-white/70" />
                      <span className="truncate">{group.label}</span>
                    </span>
                    <CaretDown
                      size={14}
                      aria-hidden="true"
                      className={cn(
                        "shrink-0 text-white/40 transition-transform duration-200",
                        isExpanded && "rotate-180",
                      )}
                    />
                  </button>

                  <div id={groupId} hidden={!isExpanded} className="ml-3.5 space-y-0.5 border-l border-white/10 py-1 pl-3">
                    {visibleLinks.map(({ to, label }) => {
                      const basePath = to.split("?")[0];
                      const isRewardsQueue = to === "/merchant/orders?tab=rewards";
                      const isOrdersMain = to === "/merchant/orders";
                      const isLoyaltyConfig = basePath === "/merchant/loyalty/config";
                      const isCustomersMain = basePath === "/merchant/customers";
                      const onRewardsTab =
                        location.pathname === "/merchant/orders" && location.search.includes("tab=rewards");
                      const isNavLinkActive = (isActive: boolean) =>
                        isRewardsQueue
                          ? onRewardsTab
                          : isOrdersMain
                            ? isActive && !onRewardsTab
                            : isLoyaltyConfig
                              ? location.pathname === "/merchant/loyalty/config"
                              : isCustomersMain
                                ? isActive && !location.pathname.startsWith("/merchant/customers/blacklist")
                                : isActive;

                      return (
                        <NavLink
                          key={to}
                          to={to}
                          end={to === "/merchant" || to === "/merchant/settings"}
                          onClick={() => setMenuOpen(false)}
                          onClickCapture={(event) => {
                            if (loyaltyConfigDirty && basePath !== location.pathname) {
                              event.preventDefault();
                              event.stopPropagation();
                              void message.warning("Các thay đổi vừa cập nhật chưa được lưu. Vui lòng lưu trước khi chuyển trang.");
                            }
                          }}
                          className={({ isActive }) => {
                            const active = isNavLinkActive(isActive);
                            return cn(
                              "group flex h-8.5 items-center gap-2 rounded-md px-2.5 text-[12.5px] font-normal text-white/65 transition duration-150 hover:bg-white/[0.06] hover:text-white",
                              active && "bg-white/[0.12] text-white font-medium shadow-2xs",
                            );
                          }}
                        >
                          {({ isActive }) => {
                            const active = isNavLinkActive(isActive);
                            return (
                              <>
                                <span
                                  className={cn(
                                    "size-1.5 shrink-0 rounded-full bg-white/25 transition",
                                    active && "bg-[#c7ec9f]",
                                  )}
                                />
                                {label}
                              </>
                            );
                          }}
                        </NavLink>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </nav>

          {/* Fixed Bottom: Settings & User Profile (Pinned to bottom-left) */}
          <div className="shrink-0 border-t border-white/[0.08] p-3 space-y-1.5">
            <NavLink
              to="/merchant/settings"
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) =>
                cn(
                  "group flex h-9.5 w-full items-center gap-3 rounded-lg px-3 text-[13px] font-medium text-white/75 transition duration-150 hover:bg-white/[0.06] hover:text-white",
                  isActive && "bg-white/[0.12] text-white font-semibold shadow-xs",
                )
              }
            >
              <Gear size={18} weight="regular" className="shrink-0 text-white/70 group-hover:text-white" />
              <span>Cấu hình</span>
            </NavLink>
            <div className="flex items-center justify-between rounded-lg bg-white/[0.04] p-2">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-[#315b3b] text-xs font-bold text-[#d8f5bb]">
                  {(user?.email?.[0] ?? "M").toUpperCase()}
                </span>
                <span className="truncate text-xs text-white/80">{user?.email ?? "Tài khoản"}</span>
              </div>
              <button
                type="button"
                aria-label="Đăng xuất"
                title="Đăng xuất"
                className="grid size-7 place-items-center rounded-md text-white/50 transition hover:bg-white/10 hover:text-white"
                onClick={() => {
                  logout();
                  navigate("/login", { replace: true });
                }}
              >
                <SignOut size={16} />
              </button>
            </div>
          </div>
        </aside>

        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#e9ede6] bg-white px-5 sm:px-7">
          <div className="flex items-center gap-3">
            <button
              aria-label="Mở menu"
              className="grid size-9 place-items-center rounded-lg text-[#294833] transition hover:bg-[#eaf0e8] lg:hidden"
              onClick={() => setMenuOpen(true)}
            >
              <List size={22} />
            </button>
            <div className="min-w-0">
              <Breadcrumb aria-label="Breadcrumb" className="text-[11px]" items={breadcrumbs} />
              <p className="font-semibold text-[15px] leading-tight text-[#11231a]">{pageTitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 sm:inline-flex">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              Hoạt động
            </span>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="mx-auto min-w-0 max-w-[1400px] p-5 sm:p-6 lg:p-8">
          <MerchantAccess />
        </main>
      </div>
    </MerchantCmsProvider>
  );
}

function MerchantAccess() {
  const { accessToken } = useAuthSession();
  const resource = useResource(() => commerce.getOwnMerchant(accessToken!), [accessToken]);
  if (resource.loading) return <LoadingState cards={2} />;
  if (resource.error) return <ErrorState message={resource.error} retry={resource.reload} />;
  if (!resource.data?.merchant.isActive)
    return <ErrorState message="Cửa hàng chưa hoạt động." retry={resource.reload} />;
  return <Outlet />;
}

function merchantBreadcrumbItems(
  pathname: string,
  search: string,
  pageTitle: string,
): BreadcrumbProps["items"] {
  if (pathname === "/merchant") return [{ title: "Tổng quan" }];
  if (pathname === "/merchant/settings") return [{ title: <Link to="/merchant">Tổng quan</Link> }, { title: "Cấu hình" }];

  let parent: { path: string; label: string } | null = null;
  let current = pageTitle;
  const query = new URLSearchParams(search);
  const orderId = Number(query.get("orderId"));
  const voucherId = Number(query.get("voucherId"));
  const requestId = Number(query.get("requestId"));

  if (pathname === "/merchant/loyalty/config" && (query.get("mode") === "new" || query.get("mode") === "edit")) {
    parent = { path: "/merchant/loyalty/history", label: "Chính sách điểm" };
    const version = query.get("version");
    current = query.get("mode") === "new"
      ? "Tạo chính sách mới"
      : `Chỉnh sửa chính sách hiện tại${version && /^\d+$/.test(version) ? ` · v${version}` : ""}`;
  } else if (Number.isSafeInteger(orderId) && orderId > 0) {
    parent = { path: "/merchant/orders", label: "Đơn hàng" };
    current = `Đơn #${orderId}`;
  } else if (Number.isSafeInteger(voucherId) && voucherId > 0) {
    parent = { path: "/merchant/orders", label: "Đơn hàng" };
    current = `Quà đổi thưởng #${voucherId}`;
  } else if (Number.isSafeInteger(requestId) && requestId > 0) {
    parent = { path: "/merchant/refund-requests", label: "Hoàn tiền" };
    current = `Yêu cầu #${requestId}`;
  } else if (/^\/merchant\/inventory\/(product|reward|voucher)\/\d+\/?$/.test(pathname)) {
    parent = pathname.includes("/inventory/voucher/") ? { path: "/merchant/vouchers", label: "Voucher" } : { path: "/merchant/products", label: "Sản phẩm" };
    current = pathname.includes("/inventory/voucher/") ? "Lượt phát hành" : "Tồn kho";
  } else if (/^\/merchant\/challenges\/(new|\d+(\/edit)?)\/?$/.test(pathname)) {
    parent = { path: "/merchant/challenges", label: "Nhiệm vụ" };
  } else if (/^\/merchant\/products\/(new|\d+\/edit)\/?$/.test(pathname)) {
    parent = { path: "/merchant/products", label: "Sản phẩm" };
    current = pathname.endsWith("/new") ? "Thêm sản phẩm" : "Chỉnh sửa sản phẩm";
  } else if (/^\/merchant\/customers\/\d+\/?$/.test(pathname)) {
    parent = { path: "/merchant/customers", label: "Khách hàng" };
    current = "Chi tiết khách hàng";
  }

  return [
    { title: <Link to="/merchant">Tổng quan</Link> },
    ...(parent ? [{ title: <Link to={parent.path}>{parent.label}</Link> }] : []),
    { title: current },
  ];
}
