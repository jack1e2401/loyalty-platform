import type { DefaultTheme } from "vitepress";

export const docsSidebar: DefaultTheme.SidebarItem[] = [
  {
    text: "Bắt đầu & Nền tảng",
    collapsed: false,
    items: [
      { text: "Tổng quan hệ thống", link: "/getting-started/overview" },
      { text: "Cài đặt & Chạy Local", link: "/getting-started/setup" },
      { text: "Xác thực & Phiên đăng nhập", link: "/getting-started/auth-and-session" },
    ],
  },
  {
    text: "Cửa hàng & Nhân sự",
    collapsed: false,
    items: [
      { text: "Thông tin Cửa hàng", link: "/merchant/store-profile" },
      { text: "Giao diện Cửa hàng", link: "/merchant/storefront-appearance" },
      { text: "Quản lý Chi nhánh", link: "/merchant/branches" },
      { text: "Nhóm phân quyền (RBAC)", link: "/merchant/role-groups" },
      { text: "Tài khoản Nhân viên", link: "/merchant/staff" },
    ],
  },
  {
    text: "Sản phẩm & Kho hàng",
    collapsed: false,
    items: [
      { text: "Danh mục Sản phẩm", link: "/commerce/categories" },
      { text: "Quản lý Sản phẩm", link: "/commerce/products" },
      { text: "Điều chỉnh Tồn kho", link: "/commerce/inventory-adjust" },
      { text: "Lịch sử biến động kho", link: "/commerce/inventory-history" },
    ],
  },
  {
    text: "Đơn hàng & Hoàn tiền",
    collapsed: false,
    items: [
      { text: "Đơn hàng & Thanh toán", link: "/orders/order-lifecycle" },
      { text: "Hoàn tiền & Thu hồi điểm", link: "/orders/refunds-and-requests" },
    ],
  },
  {
    text: "Khách hàng & Loyalty",
    collapsed: false,
    items: [
      { text: "Chính sách Tích & Đổi điểm", link: "/loyalty/program-policy" },
      { text: "Hạng thành viên theo mùa", link: "/loyalty/seasonal-tiers" },
      { text: "Danh sách & Hồ sơ Khách hàng", link: "/loyalty/customers" },
      { text: "Báo cáo & Thống kê", link: "/loyalty/analytics" },
    ],
  },
  {
    text: "Khuyến mãi & Gắn kết",
    collapsed: false,
    items: [
      { text: "Voucher & Đổi ưu đãi", link: "/engagement/vouchers" },
      { text: "Thử thách (Challenges)", link: "/engagement/challenges" },
      { text: "Sự kiện (Events)", link: "/engagement/events" },
      { text: "Quà tặng đổi điểm", link: "/engagement/gamification-rewards" },
      { text: "Hàng đợi trao quà", link: "/engagement/reward-queue" },
    ],
  },
  {
    text: "Trải nghiệm Thành viên",
    collapsed: false,
    items: [
      { text: "Hướng dẫn Mua sắm & Tích điểm", link: "/storefront/member-guide" },
    ],
  },
  {
    text: "Kỹ thuật & API (Swagger)",
    collapsed: false,
    items: [
      { text: "Tổng quan API & Swagger UI", link: "/api/overview" },
    ],
  },
];
