// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ScratchCardStage } from "../../../../apps/frontend/src/features/gamification/ScratchCardStage";
import type { StagePrizeItem } from "../../../../apps/frontend/src/features/gamification/LuckyWheelStage";

vi.mock("../../../../apps/frontend/src/features/gamification/wheel-effects", () => ({
  launchCanvasConfetti: vi.fn(),
  playWheelTickSound: vi.fn(),
  playWheelWinSound: vi.fn(),
}));

const PRIZES: StagePrizeItem[] = [
  { id: 1, label: "+50 Điểm", colorHex: "#E11D48", prizeType: "POINTS" },
  { id: 2, label: "Chúc may mắn", colorHex: "#FDE68A", prizeType: "NO_PRIZE" },
];

function DryRunHarness() {
  const [spinning, setSpinning] = useState(false);
  const [winId, setWinId] = useState<number | null>(null);
  const [rounds, setRounds] = useState(0);

  return (
    <div>
      <span data-testid="rounds">{rounds}</span>
      <ScratchCardStage
        prizes={PRIZES}
        winningPrizeId={winId}
        spinning={spinning}
        playLabel="Quay thử ngay"
        onPlay={() => {
          setWinId(1);
          setSpinning(true);
        }}
        onAnimationEnd={() => {
          setSpinning(false);
          setRounds((r) => r + 1);
        }}
      />
    </div>
  );
}

describe("ScratchCardStage", () => {
  const fillTextMock = vi.fn();
  const fillRectMock = vi.fn();
  const clearRectMock = vi.fn();

  beforeEach(() => {
    fillTextMock.mockClear();
    fillRectMock.mockClear();
    clearRectMock.mockClear();

    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => {
      return {
        globalCompositeOperation: "source-over",
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        font: "",
        textAlign: "left",
        createLinearGradient: () => ({ addColorStop: vi.fn() }),
        fillRect: fillRectMock,
        clearRect: clearRectMock,
        beginPath: vi.fn(),
        moveTo: vi.fn(),
        lineTo: vi.fn(),
        stroke: vi.fn(),
        arc: vi.fn(),
        fill: vi.fn(),
        fillText: fillTextMock,
        getImageData: () => ({ data: new Uint8ClampedArray(4) }),
      } as unknown as CanvasRenderingContext2D;
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("repaints the scratch foil and allows multiple consecutive dry-run plays", () => {
    render(<DryRunHarness />);

    // Round 1
    fireEvent.click(screen.getByRole("button", { name: "Quay thử ngay" }));
    expect(screen.getByText(/Đã cào 0%/)).toBeInTheDocument();
    expect(fillTextMock).toHaveBeenCalledWith("CÀO LỚP PHỦ BẠC TẠI ĐÂY", expect.any(Number), expect.any(Number));
    expect(fillTextMock.mock.calls.filter((c) => c[0] === "CÀO LỚP PHỦ BẠC TẠI ĐÂY")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Cào nhanh" }));
    expect(screen.getByTestId("rounds")).toHaveTextContent("1");
    expect(screen.getByRole("button", { name: "Quay thử ngay" })).toBeEnabled();

    // Round 2 (same winningPrizeId, previously failed to repaint foil because canvas wasn't mounted on first render)
    fireEvent.click(screen.getByRole("button", { name: "Quay thử ngay" }));
    expect(screen.getByText(/Đã cào 0%/)).toBeInTheDocument();
    expect(fillTextMock.mock.calls.filter((c) => c[0] === "CÀO LỚP PHỦ BẠC TẠI ĐÂY")).toHaveLength(2);

    fireEvent.click(screen.getByRole("button", { name: "Cào nhanh" }));
    expect(screen.getByTestId("rounds")).toHaveTextContent("2");
    expect(screen.getByRole("button", { name: "Quay thử ngay" })).toBeEnabled();

    // Round 3
    fireEvent.click(screen.getByRole("button", { name: "Quay thử ngay" }));
    expect(fillTextMock.mock.calls.filter((c) => c[0] === "CÀO LỚP PHỦ BẠC TẠI ĐÂY")).toHaveLength(3);
  });
});
