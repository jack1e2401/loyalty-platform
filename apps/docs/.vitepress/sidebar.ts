import type { DefaultTheme } from "vitepress";

export const docsSidebar: DefaultTheme.SidebarItem[] = [
  {
    text: "Bắt đầu nhanh",
    collapsed: false,
    items: [
      { text: "Tổng quan hệ thống", link: "/getting-started/overview" },
      { text: "Cài đặt & Chạy Local", link: "/getting-started/setup" },
    ],
  },
  {
    text: "Hướng dẫn Vận hành (CMS)",
    collapsed: false,
    items: [
      { text: "Cửa hàng & Chi nhánh", link: "/merchant/store-and-branches" },
      { text: "Nhân viên & Phân quyền (RBAC)", link: "/merchant/rbac-and-staff" },
      { text: "Chính sách Loyalty & Hạng", link: "/merchant/loyalty-policy" },
      { text: "Sản phẩm, Tồn kho & Đơn hàng", link: "/merchant/commerce-and-inventory" },
      { text: "Voucher, Quà tặng & Gamification", link: "/merchant/promotions-and-engagement" },
    ],
  },
  {
    text: "Trải nghiệm Thành viên",
    collapsed: false,
    items: [
      { text: "Hướng dẫn Storefront", link: "/storefront/member-guide" },
    ],
  },
  {
    text: "Kỹ thuật & API (Swagger)",
    collapsed: false,
    items: [
      { text: "Tổng quan API & Xác thực", link: "/api/overview" },
    ],
  },
];
