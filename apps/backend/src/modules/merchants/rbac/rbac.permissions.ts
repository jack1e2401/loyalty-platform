export const PERMISSION_KEYS = [
  "analytics.view",
  "orders.view",
  "orders.fulfill_reward",
  "orders.cancel",
  "refunds.view",
  "refunds.review",
  "catalog.view",
  "catalog.write",
  "catalog.delete",
  "inventory.view",
  "inventory.adjust",
  "customers.view",
  "customers.manage",
  "loyalty.view",
  "loyalty.write",
  "loyalty.publish",
  "loyalty.tier_reset",
  "vouchers.view",
  "vouchers.write",
  "engagement.view",
  "engagement.write",
  "engagement.delete",
  "engagement.toggle",
  "storefront.view",
  "storefront.write",
  "storefront.delete",
  "branches.view",
  "branches.write",
  "settings.view",
  "settings.write",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export type PermissionColumn = "view" | "write" | "delete" | "approve";

export interface PermissionMatrixRow {
  module: string;
  label: string;
  description: string;
  actions: Partial<Record<PermissionColumn, PermissionKey[]>>;
}

export const PERMISSION_MATRIX: PermissionMatrixRow[] = [
  {
    module: "analytics",
    label: "Tổng quan & Báo cáo",
    description: "Xem số liệu doanh thu, đơn hàng và hiệu quả loyalty",
    actions: { view: ["analytics.view"] },
  },
  {
    module: "orders",
    label: "Đơn hàng & Đổi quà",
    description: "Xem đơn hàng, trao/hủy quà thưởng và hủy đơn",
    actions: {
      view: ["orders.view"],
      write: ["orders.fulfill_reward"],
      delete: ["orders.cancel"],
    },
  },
  {
    module: "refunds",
    label: "Yêu cầu hoàn tiền",
    description: "Xem và duyệt/từ chối yêu cầu hoàn tiền của khách",
    actions: {
      view: ["refunds.view"],
      approve: ["refunds.review"],
    },
  },
  {
    module: "catalog",
    label: "Sản phẩm & Danh mục",
    description: "Quản lý sản phẩm, danh mục và giá bán",
    actions: {
      view: ["catalog.view"],
      write: ["catalog.write"],
      delete: ["catalog.delete"],
    },
  },
  {
    module: "inventory",
    label: "Tồn kho",
    description: "Theo dõi và điều chỉnh số lượng tồn kho",
    actions: {
      view: ["inventory.view"],
      write: ["inventory.adjust"],
    },
  },
  {
    module: "customers",
    label: "Khách hàng & Ví điểm",
    description: "Tra cứu thành viên, ví điểm, lịch sử giao dịch và khóa/mở khóa tài khoản",
    actions: {
      view: ["customers.view"],
      write: ["customers.manage"],
    },
  },
  {
    module: "loyalty",
    label: "Chính sách Loyalty & Hạng",
    description: "Xem, chỉnh sửa, publish chính sách và reset hạng",
    actions: {
      view: ["loyalty.view"],
      write: ["loyalty.write"],
      approve: ["loyalty.publish", "loyalty.tier_reset"],
    },
  },
  {
    module: "vouchers",
    label: "Voucher & Khuyến mãi",
    description: "Quản lý mã giảm giá và kho voucher đổi điểm",
    actions: {
      view: ["vouchers.view"],
      write: ["vouchers.write"],
    },
  },
  {
    module: "engagement",
    label: "Nhiệm vụ & Gamification",
    description: "Quản lý thử thách, mini-game và bật/tắt chiến dịch",
    actions: {
      view: ["engagement.view"],
      write: ["engagement.write"],
      delete: ["engagement.delete"],
      approve: ["engagement.toggle"],
    },
  },
  {
    module: "storefront",
    label: "Storefront & Sự kiện",
    description: "Chỉnh sửa giao diện gian hàng, media và sự kiện",
    actions: {
      view: ["storefront.view"],
      write: ["storefront.write"],
      delete: ["storefront.delete"],
    },
  },
  {
    module: "branches",
    label: "Chi nhánh",
    description: "Xem và quản lý danh sách chi nhánh cửa hàng",
    actions: {
      view: ["branches.view"],
      write: ["branches.write"],
    },
  },
  {
    module: "settings",
    label: "Cài đặt cửa hàng",
    description: "Xem và cập nhật thông tin hồ sơ cửa hàng",
    actions: {
      view: ["settings.view"],
      write: ["settings.write"],
    },
  },
];

const permissionSet = new Set<string>(PERMISSION_KEYS);

export function isValidPermissionKey(value: unknown): value is PermissionKey {
  return typeof value === "string" && permissionSet.has(value);
}

export function sanitizePermissions(input: unknown): PermissionKey[] {
  if (!Array.isArray(input)) return [];
  const unique = new Set<PermissionKey>();
  for (const item of input) {
    if (isValidPermissionKey(item)) unique.add(item);
  }
  return Array.from(unique);
}

export interface DefaultRoleGroupTemplate {
  name: string;
  description: string;
  permissions: PermissionKey[];
}

export const DEFAULT_ROLE_GROUPS: DefaultRoleGroupTemplate[] = [
  {
    name: "Quản lý",
    description: "Quản lý vận hành cửa hàng, đơn hàng, sản phẩm, khuyến mãi và báo cáo",
    permissions: [
      "analytics.view",
      "orders.view",
      "orders.fulfill_reward",
      "orders.cancel",
      "refunds.view",
      "refunds.review",
      "catalog.view",
      "catalog.write",
      "inventory.view",
      "inventory.adjust",
      "customers.view",
      "customers.manage",
      "loyalty.view",
      "vouchers.view",
      "vouchers.write",
      "engagement.view",
      "engagement.write",
      "engagement.toggle",
      "storefront.view",
      "storefront.write",
      "branches.view",
      "settings.view",
    ],
  },
  {
    name: "Thu ngân",
    description: "Xử lý đơn hàng, trao quà tại quầy và tra cứu khách hàng",
    permissions: [
      "orders.view",
      "orders.fulfill_reward",
      "customers.view",
      "catalog.view",
      "vouchers.view",
      "branches.view",
    ],
  },
];
