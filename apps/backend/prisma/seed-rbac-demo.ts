import "dotenv/config";
import { hashPassword } from "../src/lib/password.js";
import { prisma } from "../src/lib/prisma.js";

const DEMO_STAFF_PASSWORD = "Staff@123456";

async function main(): Promise<void> {
  const merchant = await prisma.merchant.findFirst({
    orderBy: { id: "asc" },
    select: { id: true, name: true },
  });
  if (!merchant) {
    throw new Error("Chưa có Merchant nào trong DB. Hãy chạy `npm run db:seed -w apps/backend` trước.");
  }

  const passwordHash = await hashPassword(DEMO_STAFF_PASSWORD);

  const result = await prisma.$transaction(async (tx) => {
    // 1. Ensure Branches exist
    const branchSpecs = [
      {
        code: "CN-Q1",
        name: "Chi nhánh Quận 1",
        address: "123 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP.HCM",
        phone: "02838221101",
      },
      {
        code: "CN-Q3",
        name: "Chi nhánh Quận 3",
        address: "45 Võ Văn Tần, Phường 6, Quận 3, TP.HCM",
        phone: "02839302202",
      },
      {
        code: "CN-TD",
        name: "Chi nhánh Thủ Đức",
        address: "88 Võ Văn Ngân, Phường Bình Thọ, TP. Thủ Đức",
        phone: "02837223303",
      },
    ];

    const branches = [];
    for (const spec of branchSpecs) {
      const branch = await tx.branch.upsert({
        where: { code: spec.code },
        create: {
          merchantId: merchant.id,
          name: spec.name,
          code: spec.code,
          address: spec.address,
          phone: spec.phone,
          status: "ACTIVE",
        },
        update: {
          name: spec.name,
          address: spec.address,
          phone: spec.phone,
          status: "ACTIVE",
        },
        select: { id: true, code: true, name: true },
      });
      branches.push(branch);
    }

    const branchByCode = new Map(branches.map((b) => [b.code, b]));

    // 2. Ensure Role Groups exist (Quản lý, Thu ngân, Kế toán / Kiểm kho)
    const managerGroup = await tx.staffRoleGroup.findUnique({
      where: { merchantId_name: { merchantId: merchant.id, name: "Quản lý" } },
      select: { id: true, name: true },
    });
    const cashierGroup = await tx.staffRoleGroup.findUnique({
      where: { merchantId_name: { merchantId: merchant.id, name: "Thu ngân" } },
      select: { id: true, name: true },
    });

    const accountantGroup = await tx.staffRoleGroup.upsert({
      where: { merchantId_name: { merchantId: merchant.id, name: "Kế toán / Kiểm kho" } },
      create: {
        merchantId: merchant.id,
        name: "Kế toán / Kiểm kho",
        description: "Xem báo cáo, đơn hàng, hoàn tiền và điều chỉnh tồn kho",
        isSystem: false,
        permissions: [
          "analytics.view",
          "orders.view",
          "refunds.view",
          "catalog.view",
          "inventory.view",
          "inventory.adjust",
          "branches.view",
        ],
      },
      update: {
        description: "Xem báo cáo, đơn hàng, hoàn tiền và điều chỉnh tồn kho",
        permissions: [
          "analytics.view",
          "orders.view",
          "refunds.view",
          "catalog.view",
          "inventory.view",
          "inventory.adjust",
          "branches.view",
        ],
      },
      select: { id: true, name: true },
    });

    // 3. Upsert Demo Staff Accounts
    const staffSpecs = [
      {
        email: "quanly.q1@incomsg.local",
        staffRole: "MANAGER" as const,
        roleGroupId: managerGroup?.id ?? null,
        branchCodes: ["CN-Q1", "CN-Q3"],
        label: "Quản lý (CN-Q1, CN-Q3)",
      },
      {
        email: "thungan.q1@incomsg.local",
        staffRole: "CASHIER" as const,
        roleGroupId: cashierGroup?.id ?? null,
        branchCodes: ["CN-Q1"],
        label: "Thu ngân (CN-Q1)",
      },
      {
        email: "thungan.q3@incomsg.local",
        staffRole: "CASHIER" as const,
        roleGroupId: cashierGroup?.id ?? null,
        branchCodes: ["CN-Q3"],
        label: "Thu ngân (CN-Q3)",
      },
      {
        email: "ketoan@incomsg.local",
        staffRole: "CASHIER" as const,
        roleGroupId: accountantGroup.id,
        branchCodes: ["CN-Q1", "CN-Q3", "CN-TD"],
        label: "Kế toán / Kiểm kho (Tất cả CN)",
      },
    ];

    const createdStaff = [];
    for (const spec of staffSpecs) {
      const user = await tx.user.upsert({
        where: { email: spec.email },
        create: {
          email: spec.email,
          passwordHash,
          role: "MERCHANT",
          staffRole: spec.staffRole,
          accountStatus: "ACTIVE",
          merchantId: merchant.id,
          staffRoleGroupId: spec.roleGroupId,
        },
        update: {
          passwordHash,
          role: "MERCHANT",
          staffRole: spec.staffRole,
          accountStatus: "ACTIVE",
          merchantId: merchant.id,
          staffRoleGroupId: spec.roleGroupId,
        },
        select: { id: true, email: true },
      });

      await tx.branchAssignment.deleteMany({ where: { userId: user.id } });
      for (const code of spec.branchCodes) {
        const branch = branchByCode.get(code);
        if (branch) {
          await tx.branchAssignment.create({
            data: { userId: user.id, branchId: branch.id },
          });
        }
      }

      createdStaff.push({ email: user.email, label: spec.label });
    }

    return { merchantName: merchant.name, branches, createdStaff };
  });

  console.log(`\nSeed RBAC & Chi nhánh thành công cho "${result.merchantName}":`);
  console.log(`- Chi nhánh: ${result.branches.map((b) => `${b.name} (${b.code})`).join(", ")}`);
  console.log(`- Mật khẩu chung cho các tài khoản staff: ${DEMO_STAFF_PASSWORD}`);
  for (const staff of result.createdStaff) {
    console.log(`  • ${staff.email} — ${staff.label}`);
  }
}

main()
  .catch((error) => {
    console.error("Seed RBAC thất bại:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
