import { Prisma } from "../../../generated/prisma/client.js";
import { HttpError } from "../../../lib/http-error.js";
import type { ChallengeRewardMode, ChallengeType } from "../../../generated/prisma/enums.js";
import { buildDefaultChallengeMilestones, type ChallengeMilestoneInput } from "./challenges.milestones.js";

function readMilestones(value: unknown, targetValue?: Prisma.Decimal): ChallengeMilestoneInput[] {
  if (!Array.isArray(value) || value.length < 1 || value.length > 10) throw new HttpError(400, "INVALID_INPUT");
  const result: ChallengeMilestoneInput[] = [];
  let previous = new Prisma.Decimal(0);
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new HttpError(400, "INVALID_INPUT");
    const milestone = item as Record<string, unknown>;
    const rawThreshold = milestone.thresholdValue;
    if (typeof rawThreshold !== "string" && !(typeof rawThreshold === "number" && Number.isSafeInteger(rawThreshold))) throw new HttpError(400, "INVALID_INPUT");
    let threshold: Prisma.Decimal;
    try { threshold = new Prisma.Decimal(String(rawThreshold)); }
    catch { throw new HttpError(400, "INVALID_INPUT"); }
    if (!threshold.isFinite() || !threshold.isInteger() || !threshold.greaterThan(0) || threshold.lessThanOrEqualTo(previous) || (targetValue && threshold.greaterThan(targetValue))) {
      throw new HttpError(400, "INVALID_INPUT");
    }
    const title = typeof milestone.title === "string" ? milestone.title.trim() : "";
    const description = milestone.description === undefined ? "" : milestone.description;
    if (!title || title.length > 80 || typeof description !== "string" || description.length > 240) throw new HttpError(400, "INVALID_INPUT");
    let rewardPoints: string | undefined;
    if (milestone.rewardPoints !== undefined && milestone.rewardPoints !== null && milestone.rewardPoints !== "") {
      let pts: Prisma.Decimal;
      try { pts = new Prisma.Decimal(String(milestone.rewardPoints)); }
      catch { throw new HttpError(400, "INVALID_INPUT"); }
      if (!pts.isFinite() || pts.lessThan(0)) throw new HttpError(400, "INVALID_INPUT");
      rewardPoints = pts.toFixed(12);
    }
    let rewardTurns: number | undefined;
    if (milestone.rewardTurns !== undefined && milestone.rewardTurns !== null) {
      if (typeof milestone.rewardTurns !== "number" || !Number.isInteger(milestone.rewardTurns) || milestone.rewardTurns < 0 || milestone.rewardTurns > 1000) {
        throw new HttpError(400, "INVALID_INPUT");
      }
      rewardTurns = milestone.rewardTurns;
    }
    result.push({
      thresholdValue: threshold.toFixed(0),
      title,
      description: description.trim(),
      ...(rewardPoints !== undefined ? { rewardPoints } : {}),
      ...(rewardTurns !== undefined ? { rewardTurns } : {}),
    });
    previous = threshold;
  }
  if (targetValue && !previous.equals(targetValue)) throw new HttpError(400, "INVALID_INPUT");
  return result;
}

export function readChallengeId(value: unknown): number { const id = Number(value); if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(400, "INVALID_INPUT"); return id; }
export function readChallengeInput(value: unknown, partial = false) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new HttpError(400, "INVALID_INPUT");
  const body = value as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  const limit = body.maxRewardRecipients;
  if (limit !== undefined) {
    if (limit !== null && (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > 2_147_483_647)) {
      throw new HttpError(400, "INVALID_INPUT");
    }
    result.maxRewardRecipients = limit;
  }
  const text = (key: string, max: number, required: boolean) => { const v = body[key]; if (v === undefined && !required) return; if (typeof v !== "string" || !v.trim() || v.length > max) throw new HttpError(400, "INVALID_INPUT"); result[key] = v.trim(); };
  text("title", 191, !partial); text("description", 20000, !partial);
  if (body.type !== undefined || !partial) { if (!["ORDER_COUNT", "DAILY_CHECKIN", "SPEND_TOTAL"].includes(String(body.type))) throw new HttpError(400, "INVALID_INPUT"); result.type = body.type as ChallengeType; }
  if (body.rewardMode !== undefined) {
    if (!["POINTS", "GAME_TURNS", "BOTH"].includes(String(body.rewardMode))) throw new HttpError(400, "INVALID_INPUT");
    result.rewardMode = body.rewardMode as ChallengeRewardMode;
  } else if (!partial) {
    result.rewardMode = "POINTS" as ChallengeRewardMode;
  }
  if (body.rewardTurns !== undefined) {
    if (typeof body.rewardTurns !== "number" || !Number.isInteger(body.rewardTurns) || body.rewardTurns < 0 || body.rewardTurns > 1000) {
      throw new HttpError(400, "INVALID_INPUT");
    }
    result.rewardTurns = body.rewardTurns;
  } else if (!partial) {
    result.rewardTurns = 0;
  }
  if (body.gameCampaignId !== undefined) {
    if (body.gameCampaignId !== null && (typeof body.gameCampaignId !== "number" || !Number.isInteger(body.gameCampaignId) || body.gameCampaignId < 1)) {
      throw new HttpError(400, "INVALID_INPUT");
    }
    result.gameCampaignId = body.gameCampaignId;
  }
  if (body.requireConsecutive !== undefined) {
    if (typeof body.requireConsecutive !== "boolean") throw new HttpError(400, "INVALID_INPUT");
    result.requireConsecutive = body.requireConsecutive;
  }
  const rewardMode = (result.rewardMode as ChallengeRewardMode | undefined) ?? "POINTS";
  for (const field of ["targetValue", "rewardPoints", "budgetTotal"] as const) {
    if (body[field] === undefined && partial) continue;
    if (body[field] === undefined && !partial && field === "rewardPoints" && rewardMode === "GAME_TURNS") {
      result.rewardPoints = new Prisma.Decimal(0);
      continue;
    }
    const raw = body[field];
    try {
      const d = new Prisma.Decimal(String(raw));
      const allowZero = field === "budgetTotal" || (field === "rewardPoints" && rewardMode === "GAME_TURNS");
      const minViolation = allowZero ? d.lessThan(0) : d.lessThanOrEqualTo(0);
      if (!d.isFinite() || minViolation || (field === "targetValue" && !d.isInteger())) throw new Error();
      result[field] = d;
    } catch {
      throw new HttpError(400, "INVALID_INPUT");
    }
  }
  for (const field of ["startsAt", "endsAt"] as const) {
    if (body[field] === undefined && partial) continue;
    const d = new Date(String(body[field]));
    if (Number.isNaN(d.getTime())) throw new HttpError(400, "INVALID_INPUT");
    result[field] = d;
  }
  if (result.startsAt instanceof Date && result.endsAt instanceof Date && result.endsAt <= result.startsAt) {
    throw new HttpError(400, "CHALLENGE_INVALID_DATE_RANGE");
  }
  if (body.milestones !== undefined) {
    const targetValue = result.targetValue instanceof Prisma.Decimal ? result.targetValue : undefined;
    result.milestones = readMilestones(body.milestones, targetValue);
  } else if (!partial) {
    result.milestones = buildDefaultChallengeMilestones(
      result.type as ChallengeType,
      (result.targetValue as Prisma.Decimal).toFixed(0),
    );
  }
  if (body.isFeatured !== undefined) { if (typeof body.isFeatured !== "boolean") throw new HttpError(400, "INVALID_INPUT"); result.isFeatured = body.isFeatured; }
  if (!partial && body.status !== undefined) { if (body.status !== "DRAFT" && body.status !== "ACTIVE") throw new HttpError(400, "INVALID_INPUT"); result.status = body.status; }
  return result;
}
