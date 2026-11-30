// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  products: vi.fn(),
}));

vi.mock("../../../../apps/frontend/src/features/merchant/merchant-page-support", () => ({
  useToken: () => "merchant-token",
  message: (error: unknown) => (error instanceof Error ? error.message : "Lỗi"),
  api: {
    listMerchantVoucherDefinitions: mocks.list,
    createVoucherDefinition: mocks.create,
    updateVoucherDefinition: mocks.update,
    listOwnProducts: mocks.products,
  },
}));

import { MerchantVouchers } from "../../../../apps/frontend/src/features/merchant/backend/BackendMerchantVouchersPage";

const definition = {
  id: 4,
  merchantId: 2,
  type: "DISCOUNT" as const,
  title: "Giảm 20.000đ",
  pointsCost: 200,
  discountAmount: "20000",
  rewardDescription: null,
  rewardProductId: null,
  isActive: true,
  availableQuantity: 12,
  issuedQuantity: 20,
};

describe("merchant voucher status action", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("exposes the status switch and waits for confirmation before toggling", async () => {
    mocks.list.mockResolvedValue({
      definitions: [definition],
      counts: { all: 1, discount: 1, reward: 0 },
      pagination: { page: 1, limit: 20, totalItems: 1, totalPages: 1 },
    });
    mocks.update.mockResolvedValue({
      definition: { ...definition, isActive: false },
    });

    render(
      <MemoryRouter>
        <MerchantVouchers />
      </MemoryRouter>,
    );

    const toggleSwitch = await screen.findByRole("switch", {
      name: "Tắt voucher Giảm 20.000đ",
    });
    fireEvent.click(toggleSwitch);

    expect(screen.getByText("Tắt voucher?")).toBeInTheDocument();
    expect(mocks.update).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Tắt voucher" }));
    await waitFor(() =>
      expect(mocks.update).toHaveBeenCalledWith(4, { isActive: false }, "merchant-token"),
    );
  });
});
