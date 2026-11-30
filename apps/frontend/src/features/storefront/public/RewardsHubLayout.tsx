import { Link, Outlet, useLocation } from "react-router-dom";
import { useAuthSession } from "../../../api/auth-session";
import { useResource } from "../../../api/useResource";
import { Button, Card, EmptyState, ErrorState, LoadingState } from "../../../components/ui";
import { commerce, money } from "../../member/member-context";
import { useStorefrontShell } from "../shared/storefront-context";

export function RewardsHubLayout() {
  const shell = useStorefrontShell();
  const { pathname } = useLocation();
  const { user } = useAuthSession();
  if (!shell) return <Outlet />;
  const isMember = user?.role === "MEMBER";
  const tabs = [
    { path: `${shell.basePath}/challenges`, label: "Nhiệm vụ", prefix: true },
    { path: `${shell.basePath}/vouchers`, label: "Ưu đãi", prefix: false },
    { path: `${shell.basePath}/rewards`, label: "Đổi quà", prefix: false },
    ...(isMember
      ? [{ path: `${shell.basePath}/rewards/history`, label: "Lịch sử đổi quà", prefix: false }]
      : []),
  ];
  const detail = /^\/s\/[^/]+\/challenges\/[^/]+/.test(pathname);
  return (
    <div>
      {!detail && (
        <nav
          aria-label="Danh mục săn thưởng"
          className="mb-5 flex gap-2 overflow-x-auto border-b border-[#e5ece3]"
        >
          {tabs.map((tab) => {
            const active = tab.prefix
              ? pathname === tab.path || pathname.startsWith(`${tab.path}/`)
              : pathname === tab.path;
            return (
              <Link
                key={tab.path}
                to={tab.path}
                aria-current={active ? "page" : undefined}
                className={`whitespace-nowrap border-b-2 px-3 py-3 text-sm font-bold ${active ? "border-[#335e3d] text-[#24452f]" : "border-transparent text-[#68786c] hover:text-[#24452f]"}`}
              >
                {tab.label}
              </Link>
            );
          })}
        </nav>
      )}
      {!isMember && (pathname === tabs[1].path || pathname === tabs[2].path) ? (
        <PublicVoucherCatalog
          merchantId={shell.merchantId}
          basePath={shell.basePath}
          rewardsOnly={pathname === tabs[2].path}
        />
      ) : (
        <Outlet context={shell} />
      )}
    </div>
  );
}

function PublicVoucherCatalog({
  merchantId,
  basePath,
  rewardsOnly,
}: {
  merchantId: number;
  basePath: string;
  rewardsOnly: boolean;
}) {
  const resource = useResource(
    () =>
      commerce
        .listPublicVoucherDefinitions(merchantId)
        .then((response) =>
          response.definitions.filter((item) =>
            item.isActive && item.type === (rewardsOnly ? "REWARD" : "DISCOUNT"),
          ),
        ),
    [merchantId, rewardsOnly],
  );
  if (resource.loading) return <LoadingState cards={2} />;
  if (resource.error) return <ErrorState message={resource.error} retry={resource.reload} />;
  if (!resource.data?.length)
    return (
      <EmptyState
        title={rewardsOnly ? "Chưa có quà tặng" : "Chưa có ưu đãi"}
        description="Các ưu đãi hiện có của cửa hàng sẽ xuất hiện tại đây."
      />
    );
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {resource.data.map((item) => (
        <Card key={item.id} className="p-5">
          <h2 className="font-extrabold text-[#20392a]">{item.title}</h2>
          <p className="mt-2 text-sm text-[#5d6f62]">
            {item.type === "DISCOUNT" && item.discountAmount
              ? `Giảm ${money(item.discountAmount)}`
              : item.rewardDescription}
          </p>
          <p className="mt-3 text-sm font-bold">{item.pointsCost.toLocaleString("vi-VN")} điểm</p>
          <Button asChild className="mt-4 w-full">
            <Link
              to={`/login?returnTo=${encodeURIComponent(`${basePath}/${rewardsOnly ? "rewards" : "vouchers"}`)}`}
            >
              Đăng nhập để bắt đầu
            </Link>
          </Button>
        </Card>
      ))}
    </div>
  );
}
