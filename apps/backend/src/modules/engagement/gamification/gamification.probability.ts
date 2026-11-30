import type { GameProbabilityMode, GamePrizeType } from "../../../generated/prisma/enums.js";

export interface PrizeCandidate {
  id: number;
  sortOrder: number;
  label: string;
  prizeType: GamePrizeType;
  weight: number;
  virtualStock: number | null;
  maxAwards: number | null;
  awardedCount: number;
  realStockAvailable: number | null;
}

export function computeRemainingCapacity(prize: PrizeCandidate): number {
  const maxAwardsRem =
    prize.maxAwards !== null ? Math.max(0, prize.maxAwards - prize.awardedCount) : Infinity;
  const virtualRem =
    prize.virtualStock !== null ? Math.max(0, prize.virtualStock - prize.awardedCount) : Infinity;
  const realRem =
    prize.realStockAvailable !== null ? Math.max(0, prize.realStockAvailable) : Infinity;

  return Math.min(maxAwardsRem, virtualRem, realRem);
}

export function computeEligiblePrizes(
  prizes: PrizeCandidate[],
  probabilityMode: GameProbabilityMode,
): PrizeCandidate[] {
  return prizes.filter((prize) => {
    const remaining = computeRemainingCapacity(prize);
    if (remaining <= 0) return false;
    if (probabilityMode === "BY_WEIGHT") {
      return prize.weight > 0;
    }
    if (remaining === Infinity) {
      return prize.weight > 0;
    }
    return true;
  });
}

export function applyPityFilter(
  eligiblePrizes: PrizeCandidate[],
  consecutiveMisses: number,
  pityThreshold: number | null,
): { prizes: PrizeCandidate[]; pityTriggered: boolean } {
  if (pityThreshold === null || pityThreshold <= 0 || consecutiveMisses < pityThreshold) {
    return { prizes: eligiblePrizes, pityTriggered: false };
  }

  const guaranteedPrizes = eligiblePrizes.filter((p) => p.prizeType !== "NO_PRIZE");
  if (guaranteedPrizes.length === 0) {
    return { prizes: eligiblePrizes, pityTriggered: false };
  }

  return { prizes: guaranteedPrizes, pityTriggered: true };
}

function effectiveWeight(
  prize: PrizeCandidate,
  probabilityMode: GameProbabilityMode,
): number {
  if (probabilityMode === "BY_REMAINING_STOCK") {
    const remaining = computeRemainingCapacity(prize);
    return Number.isFinite(remaining) ? remaining : Math.max(1, prize.weight);
  }
  return Math.max(0, prize.weight);
}

export function pickWeightedPrize(
  prizes: PrizeCandidate[],
  probabilityMode: GameProbabilityMode,
  randomFn: () => number = Math.random,
): PrizeCandidate {
  if (prizes.length === 0) {
    throw new Error("Cannot pick a prize from an empty candidate list");
  }

  const weights = prizes.map((p) => effectiveWeight(p, probabilityMode));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  if (totalWeight <= 0) {
    return prizes[0]!;
  }

  const target = Math.min(Math.max(0, randomFn()), 0.999999999999) * totalWeight;
  let cumulative = 0;
  for (let i = 0; i < prizes.length; i++) {
    cumulative += weights[i]!;
    if (target < cumulative) {
      return prizes[i]!;
    }
  }

  return prizes[prizes.length - 1]!;
}
