import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Tag } from "antd";
import { Sparkle } from "@phosphor-icons/react";
import type { StagePrizeItem } from "./LuckyWheelStage";
import { launchCanvasConfetti, playBoxPopSound, playWheelTickSound, playWheelWinSound } from "./wheel-effects";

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

const BOX_ACCENTS = ["#E11D48", "#D97706", "#059669"];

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
  const [shakeStyle, setShakeStyle] = useState<{ deg: number; scale: number }>({ deg: 0, scale: 1 });
  const confettiRef = useRef<HTMLCanvasElement | null>(null);
  const onAnimEndRef = useRef(onAnimationEnd);
  onAnimEndRef.current = onAnimationEnd;

  const prefersReduced =
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const winningPrize = prizes.find((p) => p.id === winningPrizeId) ?? null;

  const decoyPrizes = useMemo(
    () => prizes.filter((p) => p.id !== winningPrizeId).slice(0, 2),
    [prizes, winningPrizeId],
  );

  useEffect(() => {
    if (!spinning || winningPrizeId === null) return;

    setOpened(false);
    const shakeMs = prefersReduced ? 300 : 1250;
    const startTime = performance.now();
    let rafId = 0;
    let lastTick = 0;

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / shakeMs);

      if (!prefersReduced) {
        const amp = 6 + 10 * t;
        const deg = Math.sin(t * Math.PI * 14) * amp;
        const scale = 1 + 0.08 * t + Math.abs(Math.sin(t * Math.PI * 7)) * 0.04;
        setShakeStyle({ deg, scale });
      }

      if (now - lastTick > 145 && t < 0.92) {
        lastTick = now;
        playWheelTickSound(false);
      }

      if (elapsed < shakeMs) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        setShakeStyle({ deg: 0, scale: 1 });
        setOpened(true);
        playBoxPopSound(false);
        const isWin = winningPrize?.prizeType !== "NO_PRIZE";
        playWheelWinSound(false, isWin);
        if (isWin && confettiRef.current) {
          launchCanvasConfetti(confettiRef.current, prefersReduced);
        }
        window.setTimeout(() => onAnimEndRef.current?.(), 350);
      }
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [spinning, winningPrizeId, winningPrize, prefersReduced]);

  function handlePick(index: number) {
    if (disabled || spinning) return;
    setOpened(false);
    setSelectedBox(index);
    onPlay?.();
  }

  let decoyCursor = 0;

  return (
    <div className="relative flex flex-col items-center gap-4">
      <canvas
        ref={confettiRef}
        width={380}
        height={240}
        className="pointer-events-none absolute -top-6 left-1/2 z-30 -translate-x-1/2"
      />

      <div className="grid grid-cols-3 gap-3.5">
        {[0, 1, 2].map((idx) => {
          const isChosen = (selectedBox ?? 0) === idx;
          const isShaking = spinning && isChosen && !opened;
          const showWinner = isChosen && opened && winningPrize;
          const decoy = !isChosen && opened ? decoyPrizes[decoyCursor++] : null;

          return (
            <button
              key={idx}
              type="button"
              disabled={disabled || spinning}
              onClick={() => handlePick(idx)}
              style={{
                transform: isShaking
                  ? `rotate(${shakeStyle.deg}deg) scale(${shakeStyle.scale})`
                  : undefined,
                borderColor: isChosen && (spinning || opened) ? primaryColor : undefined,
                boxShadow:
                  isShaking || showWinner ? `0 12px 26px -8px ${BOX_ACCENTS[idx]}66` : undefined,
              }}
              className={`group relative flex h-40 w-28 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 p-2.5 transition-all hover:-translate-y-1.5 disabled:cursor-not-allowed ${
                showWinner
                  ? "border-amber-400 bg-gradient-to-b from-amber-50 to-white"
                  : !isChosen && (spinning || opened)
                    ? "border-stone-200 bg-stone-50/80 opacity-65"
                    : "border-stone-200 bg-white shadow-sm"
              }`}
            >
              {showWinner ? (
                <Sparkle
                  size={18}
                  weight="fill"
                  className="absolute right-2 top-2 text-amber-500 animate-pulse"
                />
              ) : null}

              <img
                src={
                  showWinner && winningPrize?.prizeType === "POINTS"
                    ? "/images/gamification/golden-coin-star.jpg"
                    : "/images/gamification/mystery-gift-box.jpg"
                }
                alt=""
                className={`h-16 w-16 rounded-xl object-cover shadow-sm transition-transform group-hover:scale-105 ${
                  decoy ? "opacity-55 grayscale" : ""
                }`}
              />

              <div className="mt-2.5 flex min-h-8 items-center justify-center text-center">
                {showWinner ? (
                  <Tag
                    color={winningPrize?.prizeType === "NO_PRIZE" ? "default" : "gold"}
                    className="m-0 max-w-full truncate font-bold"
                  >
                    {winningPrize?.label}
                  </Tag>
                ) : decoy ? (
                  <span className="line-clamp-2 text-[11px] text-stone-400">{decoy.label}</span>
                ) : (
                  <span className="text-xs font-bold text-stone-700">Hộp quà #{idx + 1}</span>
                )}
              </div>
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
          style={{
            backgroundColor: primaryColor,
            borderColor: primaryColor,
            minWidth: 200,
            height: 46,
            fontWeight: 700,
            boxShadow: `0 8px 20px -6px ${primaryColor}88`,
          }}
        >
          {spinning ? "Đang mở hộp quà..." : playLabel}
        </Button>
      ) : null}
    </div>
  );
}
