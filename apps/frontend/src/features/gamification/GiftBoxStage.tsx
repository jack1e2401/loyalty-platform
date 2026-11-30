import { useEffect, useState } from "react";
import { Button } from "antd";
import type { StagePrizeItem } from "./LuckyWheelStage";

interface GiftBoxStageProps {
  prizes: StagePrizeItem[];
  winningPrizeId: number | null;
  spinning: boolean;
  disabled?: boolean;
  primaryColor?: string;
  playLabel?: string;
  onPlay?: () => void;
  onAnimationEnd?: () => void;
}

export function GiftBoxStage({
  prizes,
  winningPrizeId,
  spinning,
  disabled,
  primaryColor = "#E11D48",
  playLabel = "Mở hộp quà",
  onPlay,
  onAnimationEnd,
}: GiftBoxStageProps) {
  const [selectedBox, setSelectedBox] = useState<number | null>(null);
  const [opened, setOpened] = useState(false);
  const winningPrize = prizes.find((p) => p.id === winningPrizeId) ?? null;

  useEffect(() => {
    if (spinning && winningPrizeId !== null) {
      setOpened(false);
      const t1 = window.setTimeout(() => setOpened(true), 450);
      const t2 = window.setTimeout(() => onAnimationEnd?.(), 1350);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
    return undefined;
  }, [spinning, winningPrizeId, onAnimationEnd]);

  function handlePick(index: number) {
    if (disabled || spinning) return;
    setSelectedBox(index);
    onPlay?.();
  }

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="grid grid-cols-3 gap-3">
        {[0, 1, 2].map((idx) => {
          const isChosen = selectedBox === idx;
          const showResult = isChosen && opened && winningPrize;
          return (
            <button
              key={idx}
              type="button"
              disabled={disabled || spinning}
              onClick={() => handlePick(idx)}
              className={`flex h-36 w-24 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 p-2 transition-all hover:-translate-y-1 disabled:cursor-not-allowed disabled:opacity-65 ${
                isChosen ? "border-amber-500 bg-amber-50 shadow-md" : "border-stone-200 bg-white shadow-sm"
              }`}
            >
              <img
                src={
                  showResult && winningPrize?.prizeType === "POINTS"
                    ? "/images/gamification/golden-coin-star.jpg"
                    : "/images/gamification/mystery-gift-box.jpg"
                }
                alt=""
                className={`h-16 w-16 rounded-xl object-cover ${spinning && isChosen ? "animate-bounce" : ""}`}
              />
              <span className="mt-2 line-clamp-2 text-center text-xs font-semibold text-stone-700">
                {showResult ? winningPrize?.label : `Hộp #${idx + 1}`}
              </span>
            </button>
          );
        })}
      </div>

      {onPlay ? (
        <Button
          type="primary"
          size="large"
          loading={spinning}
          disabled={disabled || spinning}
          onClick={() => handlePick(selectedBox ?? 0)}
          style={{ backgroundColor: primaryColor, borderColor: primaryColor, minWidth: 180, height: 44, fontWeight: 600 }}
        >
          {spinning ? "Đang mở quà..." : playLabel}
        </Button>
      ) : null}
    </div>
  );
}
