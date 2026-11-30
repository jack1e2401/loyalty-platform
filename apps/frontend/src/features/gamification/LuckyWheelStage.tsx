import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "antd";
import type { GamePrizeType } from "../../api/gamification-types";

export interface StagePrizeItem {
  id: number;
  label: string;
  colorHex: string;
  imageUrl?: string | null;
  prizeType: GamePrizeType;
}

interface LuckyWheelStageProps {
  prizes: StagePrizeItem[];
  winningPrizeId: number | null;
  spinning: boolean;
  disabled?: boolean;
  primaryColor?: string;
  playLabel?: string;
  onPlay?: () => void;
  onAnimationEnd?: () => void;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function slicePath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
}

function defaultPrizeThumb(prize: StagePrizeItem): string | null {
  if (prize.imageUrl) return prize.imageUrl;
  if (prize.prizeType === "POINTS") return "/images/gamification/golden-coin-star.jpg";
  if (prize.prizeType === "VOUCHER" || prize.prizeType === "REWARD") return "/images/gamification/mystery-gift-box.jpg";
  return null;
}

export function LuckyWheelStage({
  prizes,
  winningPrizeId,
  spinning,
  disabled,
  primaryColor = "#E11D48",
  playLabel = "Quay ngay",
  onPlay,
  onAnimationEnd,
}: LuckyWheelStageProps) {
  const [rotation, setRotation] = useState(0);
  const prevSpinRef = useRef(false);
  const prefersReduced =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const safePrizes = useMemo(
    () =>
      prizes.length >= 2
        ? prizes
        : [
            { id: -1, label: "100 Điểm", colorHex: "#F97316", prizeType: "POINTS" as const },
            { id: -2, label: "Chúc may mắn", colorHex: "#FDE68A", prizeType: "NO_PRIZE" as const },
          ],
    [prizes],
  );

  const sliceAngle = 360 / safePrizes.length;

  useEffect(() => {
    if (spinning && winningPrizeId !== null && !prevSpinRef.current) {
      prevSpinRef.current = true;
      const idx = safePrizes.findIndex((p) => p.id === winningPrizeId);
      const targetIdx = idx >= 0 ? idx : 0;
      const centerAngle = targetIdx * sliceAngle + sliceAngle / 2;
      const desiredOffset = (360 - centerAngle) % 360;
      setRotation((prev) => {
        const currentMod = ((prev % 360) + 360) % 360;
        const delta = (desiredOffset - currentMod + 360) % 360;
        const extraSpins = prefersReduced ? 360 : 360 * 5;
        return prev + extraSpins + delta;
      });
    } else if (!spinning) {
      prevSpinRef.current = false;
    }
  }, [spinning, winningPrizeId, safePrizes, sliceAngle, prefersReduced]);

  useEffect(() => {
    if (!spinning || winningPrizeId === null) return;
    const durationMs = prefersReduced ? 350 : 4200;
    const timer = window.setTimeout(() => {
      onAnimationEnd?.();
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [spinning, winningPrizeId, prefersReduced, onAnimationEnd]);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative flex items-center justify-center" style={{ width: 320, height: 320 }}>
        {/* Pointer at 12 o'clock */}
        <div
          className="absolute -top-2 left-1/2 z-20 -translate-x-1/2 drop-shadow-md"
          aria-hidden="true"
        >
          <svg width="34" height="38" viewBox="0 0 34 38">
            <path
              d="M17 36L3 8C1.5 4.5 4 1 8 1H26C30 1 32.5 4.5 31 8L17 36Z"
              fill={primaryColor}
              stroke="#FFFBEB"
              strokeWidth="3"
            />
            <circle cx="17" cy="11" r="4.5" fill="#FEF3C7" />
          </svg>
        </div>

        {/* Outer decorative bezel */}
        <div
          className="relative h-full w-full rounded-full p-2.5 shadow-xl"
          style={{
            background: `linear-gradient(135deg, ${primaryColor}, #F59E0B)`,
            boxShadow: "0 16px 36px -10px rgba(225, 29, 72, 0.35)",
          }}
        >
          <div
            className="h-full w-full overflow-hidden rounded-full bg-white"
            style={{
              transform: `rotate(${rotation}deg)`,
              transition: prefersReduced
                ? "transform 300ms ease-out"
                : "transform 4.1s cubic-bezier(0.12, 0.85, 0.18, 1)",
            }}
          >
            <svg viewBox="0 0 300 300" className="h-full w-full">
              <defs>
                {safePrizes.map((prize, idx) => (
                  <clipPath key={`clip-${prize.id}-${idx}`} id={`wheel-thumb-${idx}`}>
                    <circle cx="0" cy="0" r="14" />
                  </clipPath>
                ))}
              </defs>
              {safePrizes.map((prize, idx) => {
                const startAngle = idx * sliceAngle;
                const endAngle = startAngle + sliceAngle;
                const midAngle = startAngle + sliceAngle / 2;
                const textPos = polarToCartesian(150, 150, 96, midAngle);
                const imgPos = polarToCartesian(150, 150, 62, midAngle);
                const thumb = defaultPrizeThumb(prize);
                const isLight = /^#f[0-9a-f]{5}$/i.test(prize.colorHex) || prize.colorHex.toUpperCase() === "#FDE68A";

                return (
                  <g key={`${prize.id}-${idx}`}>
                    <path
                      d={slicePath(150, 150, 148, startAngle, endAngle)}
                      fill={prize.colorHex || "#F97316"}
                      stroke="#FFFDF9"
                      strokeWidth="2"
                    />
                    <text
                      x={textPos.x}
                      y={textPos.y}
                      fill={isLight ? "#1F2937" : "#FFFFFF"}
                      fontSize={safePrizes.length > 8 ? "9.5" : "11"}
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${midAngle}, ${textPos.x}, ${textPos.y})`}
                    >
                      {prize.label.length > 14 ? `${prize.label.slice(0, 13)}…` : prize.label}
                    </text>
                    {thumb ? (
                      <g transform={`translate(${imgPos.x}, ${imgPos.y}) rotate(${midAngle})`}>
                        <circle r="15" fill="#FFFDF9" opacity="0.92" />
                        <image
                          href={thumb}
                          x="-14"
                          y="-14"
                          width="28"
                          height="28"
                          clipPath={`url(#wheel-thumb-${idx})`}
                          preserveAspectRatio="xMidYMid slice"
                        />
                      </g>
                    ) : null}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Center hub button */}
          <button
            type="button"
            onClick={onPlay}
            disabled={disabled || spinning}
            className="absolute left-1/2 top-1/2 z-10 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-4 border-amber-100 bg-white shadow-lg transition-transform hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
            aria-label={playLabel}
          >
            <img
              src="/images/gamification/lucky-wheel-badge.jpg"
              alt=""
              className="h-12 w-12 rounded-full object-cover"
            />
          </button>
        </div>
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
          {spinning ? "Đang quay..." : playLabel}
        </Button>
      ) : null}
    </div>
  );
}
