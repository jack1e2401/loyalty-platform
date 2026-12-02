import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Progress, Tag } from "antd";
import { HandPointing, Sparkle } from "@phosphor-icons/react";
import type { StagePrizeItem } from "./LuckyWheelStage";
import { launchCanvasConfetti, playWheelTickSound, playWheelWinSound } from "./wheel-effects";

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

const CARD_W = 340;
const CARD_H = 210;

export function ScratchCardStage({
  prizes,
  winningPrizeId,
  spinning,
  disabled,
  primaryColor = "#E11D48",
  playLabel = "Lấy thẻ cào",
  onPlay,
  onAnimationEnd,
}: ScratchCardStageProps) {
  const [revealed, setRevealed] = useState(false);
  const [scratchPct, setScratchPct] = useState(0);
  const foilRef = useRef<HTMLCanvasElement | null>(null);
  const confettiRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const lastSoundRef = useRef(0);
  const completedRef = useRef(false);
  const onAnimEndRef = useRef(onAnimationEnd);
  onAnimEndRef.current = onAnimationEnd;

  const winningPrize = prizes.find((p) => p.id === winningPrizeId) ?? null;

  const paintFoil = useCallback(() => {
    const canvas = foilRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.globalCompositeOperation = "source-over";
    const grad = ctx.createLinearGradient(0, 0, CARD_W, CARD_H);
    grad.addColorStop(0, "#CBD5E1");
    grad.addColorStop(0.35, "#F1F5F9");
    grad.addColorStop(0.65, "#94A3B8");
    grad.addColorStop(1, "#E2E8F0");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    // Diagonal metallic shimmer stripes
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 10;
    for (let x = -CARD_H; x < CARD_W + CARD_H; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + CARD_H * 0.6, CARD_H);
      ctx.stroke();
    }

    ctx.fillStyle = "#334155";
    ctx.font = "bold 16px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("CÀO LỚP PHỦ BẠC TẠI ĐÂY", CARD_W / 2, CARD_H / 2 - 4);
    ctx.font = "12px sans-serif";
    ctx.fillStyle = "#475569";
    ctx.fillText("Dùng chuột hoặc ngón tay chà nhẹ lên thẻ", CARD_W / 2, CARD_H / 2 + 20);
  }, []);

  useEffect(() => {
    if (spinning && winningPrizeId !== null) {
      completedRef.current = false;
      isDrawingRef.current = false;
      setRevealed(false);
      setScratchPct(0);
    }
  }, [spinning, winningPrizeId]);

  useEffect(() => {
    if (spinning && !revealed && winningPrizeId !== null) {
      paintFoil();
    }
  }, [spinning, revealed, winningPrizeId, paintFoil]);

  const finishReveal = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setRevealed(true);
    setScratchPct(100);
    const canvas = foilRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      ctx?.clearRect(0, 0, CARD_W, CARD_H);
    }
    const isWin = winningPrize?.prizeType !== "NO_PRIZE";
    playWheelWinSound(false, isWin);
    if (isWin && confettiRef.current) {
      launchCanvasConfetti(confettiRef.current, false);
    }
    onAnimEndRef.current?.();
  }, [winningPrize]);

  function measureScratched(): number {
    const canvas = foilRef.current;
    if (!canvas) return 0;
    const ctx = canvas.getContext("2d");
    if (!ctx) return 0;
    const data = ctx.getImageData(0, 0, CARD_W, CARD_H).data;
    let cleared = 0;
    const total = CARD_W * CARD_H;
    // Sample every 16th pixel for fast 60fps measurement
    for (let i = 3; i < data.length; i += 64) {
      if (data[i] < 128) cleared += 16;
    }
    return Math.min(100, Math.round((cleared / total) * 100));
  }

  function scratchAt(clientX: number, clientY: number) {
    if (!spinning || completedRef.current) return;
    const canvas = foilRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * CARD_W;
    const y = ((clientY - rect.top) / rect.height) * CARD_H;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 24, 0, Math.PI * 2);
    ctx.fill();

    const now = performance.now();
    if (now - lastSoundRef.current > 75) {
      lastSoundRef.current = now;
      playWheelTickSound(false);
    }

    const pct = measureScratched();
    setScratchPct(pct);
    if (pct >= 45) {
      finishReveal();
    }
  }

  return (
    <div className="relative flex w-full flex-col items-center gap-4">
      <div className="relative aspect-[340/210] w-full max-w-[340px] overflow-hidden rounded-2xl border-2 border-amber-300 shadow-xl">
        {/* Confetti overlay */}
        <canvas
          ref={confettiRef}
          width={CARD_W}
          height={CARD_H}
          className="pointer-events-none absolute inset-0 z-30 h-full w-full"
        />

        {/* Underlying Prize Layer */}
        <div
          className="flex h-full w-full flex-col items-center justify-center p-5 text-center"
          style={{
            background:
              winningPrize && (spinning || revealed)
                ? "radial-gradient(circle at 50% 30%, #FFFBEB 0%, #FDE68A 100%)"
                : `linear-gradient(135deg, ${primaryColor} 0%, #F59E0B 100%)`,
          }}
        >
          {winningPrize && (spinning || revealed) ? (
            <div className="flex flex-col items-center gap-2">
              <img
                src={
                  winningPrize.imageUrl ??
                  (winningPrize.prizeType === "POINTS"
                    ? "/images/gamification/golden-coin-star.jpg"
                    : "/images/gamification/mystery-gift-box.jpg")
                }
                alt=""
                className="h-20 w-20 rounded-2xl border-2 border-white object-cover shadow-md"
              />
              <Tag
                color={winningPrize.prizeType === "NO_PRIZE" ? "default" : "gold"}
                className="m-0 px-3 py-0.5 text-sm font-bold"
              >
                {winningPrize.label}
              </Tag>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-white">
              <img
                src="/images/gamification/golden-coin-star.jpg"
                alt=""
                className="h-16 w-16 rounded-full border-2 border-white/80 object-cover shadow-md"
              />
              <div className="flex items-center gap-1.5 text-base font-extrabold tracking-wide">
                <Sparkle size={18} weight="fill" />
                <span>THẺ CÀO MAY MẮN</span>
              </div>
              <div className="text-xs opacity-90">Bấm nút bên dưới để nhận thẻ cào mới</div>
            </div>
          )}
        </div>

        {/* Interactive Scratch Foil Canvas */}
        {spinning && !revealed ? (
          <canvas
            ref={foilRef}
            width={CARD_W}
            height={CARD_H}
            className="absolute inset-0 z-20 h-full w-full cursor-crosshair touch-none"
            onPointerDown={(e) => {
              isDrawingRef.current = true;
              (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
              scratchAt(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!isDrawingRef.current) return;
              scratchAt(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              isDrawingRef.current = false;
            }}
            onPointerCancel={() => {
              isDrawingRef.current = false;
            }}
          />
        ) : null}
      </div>

      {spinning && !revealed ? (
        <div className="flex w-72 flex-col items-center gap-2">
          <div className="flex w-full items-center justify-between text-xs font-medium text-stone-600">
            <span className="flex items-center gap-1">
              <HandPointing size={14} className="text-amber-600" />
              Đã cào {scratchPct}% (cào từ 45% để mở)
            </span>
            <Button size="small" type="link" onClick={finishReveal} style={{ padding: 0 }}>
              Cào nhanh
            </Button>
          </div>
          <Progress percent={Math.min(100, Math.round((scratchPct / 45) * 100))} showInfo={false} strokeColor={primaryColor} size="small" />
        </div>
      ) : onPlay ? (
        <Button
          type="primary"
          size="large"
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
          {playLabel}
        </Button>
      ) : null}
    </div>
  );
}
