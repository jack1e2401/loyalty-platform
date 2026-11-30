import { useEffect, useState } from "react";
import { Button, Tag } from "antd";
import type { StagePrizeItem } from "./LuckyWheelStage";

interface ScratchCardStageProps {
  prizes: StagePrizeItem[];
  winningPrizeId: number | null;
  spinning: boolean;
  disabled?: boolean;
  primaryColor?: string;
  playLabel?: string;
  onPlay?: () => void;
  onAnimationEnd?: () => void;
}

export function ScratchCardStage({
  prizes,
  winningPrizeId,
  spinning,
  disabled,
  primaryColor = "#E11D48",
  playLabel = "Cào thẻ ngay",
  onPlay,
  onAnimationEnd,
}: ScratchCardStageProps) {
  const [scratched, setScratched] = useState(false);
  const winningPrize = prizes.find((p) => p.id === winningPrizeId) ?? null;

  useEffect(() => {
    if (spinning && winningPrizeId !== null) {
      setScratched(false);
      const t1 = window.setTimeout(() => setScratched(true), 250);
      const t2 = window.setTimeout(() => onAnimationEnd?.(), 1200);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
    return undefined;
  }, [spinning, winningPrizeId, onAnimationEnd]);

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="relative flex h-56 w-80 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-amber-200 p-5 text-center shadow-lg transition-all"
        style={{
          background: scratched
            ? "linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)"
            : `linear-gradient(135deg, ${primaryColor} 0%, #F59E0B 100%)`,
        }}
      >
        {scratched && winningPrize ? (
          <div className="flex flex-col items-center gap-2">
            <img
              src={
                winningPrize.imageUrl ??
                (winningPrize.prizeType === "POINTS"
                  ? "/images/gamification/golden-coin-star.jpg"
                  : "/images/gamification/mystery-gift-box.jpg")
              }
              alt=""
              className="h-20 w-20 rounded-xl object-cover shadow"
            />
            <Tag color={winningPrize.prizeType === "NO_PRIZE" ? "default" : "gold"} className="m-0 text-sm font-semibold">
              {winningPrize.label}
            </Tag>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 text-white">
            <img
              src="/images/gamification/golden-coin-star.jpg"
              alt=""
              className="h-16 w-16 rounded-full border-2 border-white/70 object-cover shadow"
            />
            <div className="text-base font-bold tracking-wide">THẺ CÀO MAY MẮN</div>
            <div className="text-xs opacity-90">Nhấn nút bên dưới để cào lớp phủ bạc</div>
          </div>
        )}
      </div>

      {onPlay ? (
        <Button
          type="primary"
          size="large"
          loading={spinning}
          disabled={disabled || spinning}
          onClick={onPlay}
          style={{ backgroundColor: primaryColor, borderColor: primaryColor, minWidth: 180, height: 44, fontWeight: 600 }}
        >
          {spinning ? "Đang cào thẻ..." : playLabel}
        </Button>
      ) : null}
    </div>
  );
}
