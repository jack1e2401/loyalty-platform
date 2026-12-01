import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "antd";
import { SpeakerHigh, SpeakerSlash } from "@phosphor-icons/react";
import type { GamePrizeType } from "../../api/gamification-types";
import { launchCanvasConfetti, playWheelTickSound, playWheelWinSound } from "./wheel-effects";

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
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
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

const LED_COUNT = 24;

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
  const [flapperAngle, setFlapperAngle] = useState(0);
  const [ledTick, setLedTick] = useState(0);
  const [muted, setMuted] = useState(false);
  const [landedId, setLandedId] = useState<number | null>(null);

  const rotationRef = useRef(0);
  const confettiRef = useRef<HTMLCanvasElement | null>(null);
  const onAnimEndRef = useRef(onAnimationEnd);
  onAnimEndRef.current = onAnimationEnd;
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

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
  const safePrizesRef = useRef(safePrizes);
  safePrizesRef.current = safePrizes;
  const sliceAngleRef = useRef(sliceAngle);
  sliceAngleRef.current = sliceAngle;

  useEffect(() => {
    const interval = window.setInterval(() => {
      setLedTick((t) => (t + 1) % LED_COUNT);
    }, spinning ? 130 : 450);
    return () => window.clearInterval(interval);
  }, [spinning]);

  useEffect(() => {
    if (!spinning || winningPrizeId === null) return;

    const currentPrizes = safePrizesRef.current;
    const currentSliceAngle = sliceAngleRef.current;

    setLandedId(null);
    const idx = currentPrizes.findIndex((p) => p.id === winningPrizeId);
    const targetIdx = idx >= 0 ? idx : 0;
    const winningPrize = currentPrizes[targetIdx];
    const jitter = (Math.random() - 0.5) * currentSliceAngle * 0.45;
    const centerAngle = targetIdx * currentSliceAngle + currentSliceAngle / 2 + jitter;
    const desiredOffset = (360 - centerAngle + 360) % 360;

    const startDeg = rotationRef.current;
    const currentMod = ((startDeg % 360) + 360) % 360;
    const delta = (desiredOffset - currentMod + 360) % 360;
    const totalSpin = (prefersReduced ? 360 : 360 * 7) + delta;

    const anticipationMs = prefersReduced ? 0 : 280;
    const spinMs = prefersReduced ? 800 : 9500;
    const backPull = prefersReduced ? 0 : 10;

    let rafId = 0;
    let lastPegIndex = Math.floor(startDeg / currentSliceAngle);
    let flapperResetTimer = 0;
    let stopConfetti: (() => void) | null = null;
    const startTime = performance.now();

    const frame = (now: number) => {
      const elapsed = now - startTime;
      let currentDeg = startDeg;
      let speedFactor = 1;

      if (elapsed < anticipationMs) {
        const t = elapsed / anticipationMs;
        currentDeg = startDeg - backPull * Math.sin(t * Math.PI * 0.5);
      } else {
        const spinElapsed = Math.min(spinMs, elapsed - anticipationMs);
        const t = spinElapsed / spinMs;
        // Gentle cruise + long gradual deceleration (~6s active spin + ~3.5s slow-down)
        const ramp = t < 0.08 ? Math.sin((t / 0.08) * Math.PI * 0.5) : 1;
        const coast = 1 - Math.pow(1 - t, 2.05);
        const eased = t < 0.08 ? coast * (0.35 + 0.65 * ramp) : coast;
        speedFactor = Math.max(0.15, Math.pow(1 - t, 1.35));
        currentDeg = startDeg - backPull + (totalSpin + backPull) * eased;
      }

      rotationRef.current = currentDeg;
      setRotation(currentDeg);

      const pegIndex = Math.floor(currentDeg / currentSliceAngle);
      if (pegIndex !== lastPegIndex && elapsed >= anticipationMs) {
        lastPegIndex = pegIndex;
        if (!prefersReduced) {
          const kickAngle = Math.round(-16 - 14 * speedFactor);
          const resetMs = Math.round(70 + 110 * (1 - speedFactor));
          setFlapperAngle(kickAngle);
          window.clearTimeout(flapperResetTimer);
          flapperResetTimer = window.setTimeout(() => setFlapperAngle(0), resetMs);
        }
        playWheelTickSound(mutedRef.current);
      }

      if (elapsed < anticipationMs + spinMs) {
        rafId = window.requestAnimationFrame(frame);
      } else {
        setFlapperAngle(0);
        setLandedId(winningPrize.id);
        const isWin = winningPrize.prizeType !== "NO_PRIZE";
        playWheelWinSound(mutedRef.current, isWin);
        if (isWin && confettiRef.current) {
          stopConfetti = launchCanvasConfetti(confettiRef.current, prefersReduced);
        }
        onAnimEndRef.current?.();
      }
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(flapperResetTimer);
      stopConfetti?.();
    };
  }, [spinning, winningPrizeId, prefersReduced]);

  return (
    <div className="relative flex w-full flex-col items-center gap-4">
      <button
        type="button"
        onClick={() => setMuted((m) => !m)}
        className="absolute right-1 top-0 z-30 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-stone-200 bg-white/90 text-stone-600 shadow-sm transition hover:bg-stone-100"
        title={muted ? "Bật âm thanh" : "Tắt âm thanh"}
        aria-label={muted ? "Bật âm thanh" : "Tắt âm thanh"}
      >
        {muted ? <SpeakerSlash size={16} /> : <SpeakerHigh size={16} />}
      </button>

      <div className="relative flex items-center justify-center" style={{ width: 344, height: 344 }}>
        {/* Confetti overlay canvas */}
        <canvas
          ref={confettiRef}
          width={380}
          height={380}
          className="pointer-events-none absolute -inset-4 z-30 h-[376px] w-[376px]"
        />

        {/* Animated Flapper / Pointer at 12 o'clock */}
        <div
          className="pointer-events-none absolute -top-3 left-1/2 z-20 origin-[50%_10px] -translate-x-1/2 drop-shadow-lg"
          style={{
            transform: `rotate(${flapperAngle}deg)`,
            transition: flapperAngle === 0 ? "transform 130ms cubic-bezier(0.2, 1.4, 0.4, 1)" : "transform 35ms ease-out",
          }}
          aria-hidden="true"
        >
          <svg width="38" height="44" viewBox="0 0 38 44">
            <path
              d="M19 42L4 10C2 5.5 5 1 10 1H28C33 1 36 5.5 34 10L19 42Z"
              fill={primaryColor}
              stroke="#FFFBEB"
              strokeWidth="3.5"
            />
            <circle cx="19" cy="12" r="5" fill="#FEF3C7" />
          </svg>
        </div>

        {/* Outer glowing rim with 24 chasing LED bulbs */}
        <div
          className="relative h-full w-full rounded-full p-4 shadow-2xl"
          style={{
            background: `radial-gradient(circle at 30% 25%, #FBBF24, ${primaryColor} 78%)`,
            boxShadow: spinning
              ? `0 0 36px 4px ${primaryColor}66, 0 18px 40px -10px rgba(0,0,0,0.35)`
              : "0 18px 36px -12px rgba(225, 29, 72, 0.38)",
          }}
        >
          {Array.from({ length: LED_COUNT }, (_, i) => {
            const angle = (i * 360) / LED_COUNT;
            const pos = polarToCartesian(172, 172, 163, angle);
            const lit = spinning ? (i + ledTick) % 3 === 0 : (i + ledTick) % 2 === 0;
            return (
              <span
                key={i}
                className="pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-150"
                style={{
                  left: pos.x,
                  top: pos.y,
                  backgroundColor: lit ? "#FEF08A" : "#991B1B",
                  boxShadow: lit ? "0 0 8px 2px #FDE047" : "none",
                  opacity: lit ? 1 : 0.45,
                }}
              />
            );
          })}

          {/* Rotating Wheel SVG */}
          <div className="relative h-full w-full overflow-hidden rounded-full bg-white ring-4 ring-amber-100/90">
            <div className="h-full w-full" style={{ transform: `rotate(${rotation}deg)` }}>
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
                const textPos = polarToCartesian(150, 150, 100, midAngle);
                const imgPos = polarToCartesian(150, 150, 62, midAngle);
                const pegPos = polarToCartesian(150, 150, 144, startAngle);
                const thumb = defaultPrizeThumb(prize);
                const isWinner = landedId === prize.id && !spinning;
                const isLight = /^#f[0-9a-f]{5}$/i.test(prize.colorHex) || prize.colorHex.toUpperCase() === "#FDE68A";

                return (
                  <g key={`${prize.id}-${idx}`}>
                    <path
                      d={slicePath(150, 150, 148, startAngle, endAngle)}
                      fill={prize.colorHex || "#F97316"}
                      stroke={isWinner ? "#FEF08A" : "#FFFDF9"}
                      strokeWidth={isWinner ? "4" : "2"}
                      opacity={landedId !== null && !spinning && !isWinner ? 0.72 : 1}
                    />
                    <text
                      x={textPos.x}
                      y={textPos.y}
                      fill={isLight ? "#1F2937" : "#FFFFFF"}
                      fontSize={safePrizes.length > 8 ? "9.5" : "11"}
                      fontWeight="800"
                      textAnchor="middle"
                      dominantBaseline="middle"
                      transform={`rotate(${midAngle}, ${textPos.x}, ${textPos.y})`}
                    >
                      {prize.label.length > 14 ? `${prize.label.slice(0, 13)}…` : prize.label}
                    </text>
                    {thumb ? (
                      <g transform={`translate(${imgPos.x}, ${imgPos.y}) rotate(${midAngle})`}>
                        <circle r="15" fill="#FFFDF9" opacity="0.95" />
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
                    {/* Rim Peg */}
                    <circle cx={pegPos.x} cy={pegPos.y} r="3.5" fill="#FFFBEB" stroke="#B45309" strokeWidth="1.2" />
                  </g>
                );
              })}
            </svg>
            </div>
            {/* Static 3D glossy rim & inner shadow overlay */}
            <div
              className="pointer-events-none absolute inset-0 rounded-full"
              style={{
                background: "radial-gradient(circle at 32% 24%, rgba(255,255,255,0.28) 0%, rgba(255,255,255,0) 52%)",
                boxShadow: "inset 0 4px 14px rgba(0,0,0,0.26)",
              }}
            />
          </div>

          {/* Center hub button */}
          <button
            type="button"
            onClick={onPlay}
            disabled={disabled || spinning}
            className="absolute left-1/2 top-1/2 z-10 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border-4 border-amber-100 bg-white shadow-xl transition-transform hover:scale-105 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
            aria-label={playLabel}
          >
            <img
              src="/images/gamification/lucky-wheel-badge.jpg"
              alt=""
              className={`h-12 w-12 rounded-full object-cover ${spinning ? "animate-pulse" : ""}`}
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
          style={{
            backgroundColor: primaryColor,
            borderColor: primaryColor,
            minWidth: 200,
            height: 46,
            fontWeight: 700,
            boxShadow: `0 8px 20px -6px ${primaryColor}88`,
          }}
        >
          {spinning ? "Đang quay..." : playLabel}
        </Button>
      ) : null}
    </div>
  );
}
