import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyPityFilter,
  computeEligiblePrizes,
  computeRemainingCapacity,
  pickWeightedPrize,
  type PrizeCandidate,
} from "../../../../apps/backend/src/modules/engagement/gamification/gamification.probability.js";

function makePrize(overrides: Partial<PrizeCandidate> = {}): PrizeCandidate {
  return {
    id: 1,
    sortOrder: 0,
    label: "100 Points",
    prizeType: "POINTS",
    weight: 50,
    virtualStock: null,
    maxAwards: null,
    awardedCount: 0,
    realStockAvailable: null,
    ...overrides,
  };
}

describe("gamification.probability", () => {
  it("computes remaining capacity from the tightest cap", () => {
    assert.equal(computeRemainingCapacity(makePrize()), Infinity);
    assert.equal(
      computeRemainingCapacity(makePrize({ maxAwards: 10, awardedCount: 4, virtualStock: 8, realStockAvailable: 3 })),
      3,
    );
    assert.equal(
      computeRemainingCapacity(makePrize({ maxAwards: 5, awardedCount: 5, realStockAvailable: 10 })),
      0,
    );
  });

  it("filters ineligible prizes in BY_WEIGHT and BY_REMAINING_STOCK modes", () => {
    const prizes: PrizeCandidate[] = [
      makePrize({ id: 1, weight: 0 }),
      makePrize({ id: 2, weight: 20, maxAwards: 2, awardedCount: 2 }),
      makePrize({ id: 3, weight: 30, realStockAvailable: 0 }),
      makePrize({ id: 4, weight: 50, maxAwards: 5, awardedCount: 1 }),
    ];

    const byWeight = computeEligiblePrizes(prizes, "BY_WEIGHT");
    assert.deepEqual(byWeight.map((p) => p.id), [4]);

    const byStock = computeEligiblePrizes(
      [makePrize({ id: 10, weight: 0, virtualStock: 4, awardedCount: 1 })],
      "BY_REMAINING_STOCK",
    );
    assert.deepEqual(byStock.map((p) => p.id), [10]);
  });

  it("applies pity filter only when consecutiveMisses reaches threshold and non-miss prizes exist", () => {
    const miss = makePrize({ id: 1, prizeType: "NO_PRIZE", label: "Miss" });
    const win = makePrize({ id: 2, prizeType: "POINTS", label: "Win" });

    assert.equal(applyPityFilter([miss, win], 2, 3).pityTriggered, false);

    const triggered = applyPityFilter([miss, win], 3, 3);
    assert.equal(triggered.pityTriggered, true);
    assert.deepEqual(triggered.prizes.map((p) => p.id), [2]);

    const fallback = applyPityFilter([miss], 5, 3);
    assert.equal(fallback.pityTriggered, false);
    assert.deepEqual(fallback.prizes.map((p) => p.id), [1]);
  });

  it("picks weighted prizes deterministically across weight and stock modes", () => {
    const a = makePrize({ id: 1, weight: 20, virtualStock: 10, awardedCount: 9 }); // stock rem = 1
    const b = makePrize({ id: 2, weight: 80, virtualStock: 10, awardedCount: 1 }); // stock rem = 9

    assert.equal(pickWeightedPrize([a, b], "BY_WEIGHT", () => 0.1).id, 1);
    assert.equal(pickWeightedPrize([a, b], "BY_WEIGHT", () => 0.25).id, 2);

    assert.equal(pickWeightedPrize([a, b], "BY_REMAINING_STOCK", () => 0.05).id, 1);
    assert.equal(pickWeightedPrize([a, b], "BY_REMAINING_STOCK", () => 0.15).id, 2);
  });
});
