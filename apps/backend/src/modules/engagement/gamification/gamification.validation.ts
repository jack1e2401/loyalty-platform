import { createHash } from "node:crypto";
import { Prisma } from "../../../generated/prisma/client.js";
import type {
  GameFloatingPosition,
  GamePrizeType,
  GameProbabilityMode,
  GameType,
} from "../../../generated/prisma/enums.js";
import { isSafeImageUrl, sanitizeRichHtml } from "../../../lib/html-sanitizer.js";
import { HttpError } from "../../../lib/http-error.js";

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export function readGameCampaignId(value: unknown): number {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(400, "INVALID_INPUT");
  return id;
}

function readOptionalSafeUrl(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string" || !isSafeImageUrl(value)) {
    throw new HttpError(400, "INVALID_IMAGE_URL");
  }
  return value.trim();
}

function readInt(value: unknown, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new HttpError(400, "INVALID_INPUT");
  }
  return value;
}

function readDate(value: unknown): Date {
  const d = new Date(String(value));
  if (Number.isNaN(d.getTime())) throw new HttpError(400, "INVALID_INPUT");
  return d;
}

export interface CampaignValidatedInput {
  title?: string;
  description?: string | null;
  rulesHtml?: string | null;
  gameType?: GameType;
  probabilityMode?: GameProbabilityMode;
  initialFreeTurns?: number;
  dailyFreeTurns?: number;
  maxPlaysPerDay?: number | null;
  turnPointCost?: number | null;
  maxPointExchangePerDay?: number | null;
  pityThreshold?: number | null;
  floatingButtonEnabled?: boolean;
  floatingButtonPosition?: GameFloatingPosition;
  floatingButtonLabel?: string | null;
  themeConfig?: Prisma.InputJsonValue;
  isFeatured?: boolean;
  startsAt?: Date;
  endsAt?: Date;
}

export function readCampaignInput(value: unknown, partial = false): CampaignValidatedInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, "INVALID_INPUT");
  }
  const body = value as Record<string, unknown>;
  const result: CampaignValidatedInput = {};

  if (body.title !== undefined || !partial) {
    if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 191) {
      throw new HttpError(400, "INVALID_INPUT");
    }
    result.title = body.title.trim();
  }

  if (body.description !== undefined) {
    if (body.description === null || body.description === "") {
      result.description = null;
    } else if (typeof body.description === "string" && body.description.length <= 1000) {
      result.description = body.description.trim();
    } else {
      throw new HttpError(400, "INVALID_INPUT");
    }
  }

  if (body.rulesHtml !== undefined) {
    if (body.rulesHtml === null || body.rulesHtml === "") {
      result.rulesHtml = null;
    } else if (typeof body.rulesHtml === "string" && body.rulesHtml.length <= 50000) {
      if (/data:image\//i.test(body.rulesHtml)) {
        throw new HttpError(400, "BASE64_IMAGE_NOT_ALLOWED");
      }
      const sanitized = sanitizeRichHtml(body.rulesHtml);
      result.rulesHtml = sanitized || null;
    } else {
      throw new HttpError(400, "INVALID_INPUT");
    }
  }

  if (body.gameType !== undefined || !partial) {
    if (!["LUCKY_WHEEL", "SCRATCH_CARD", "GIFT_BOX"].includes(String(body.gameType ?? "LUCKY_WHEEL"))) {
      throw new HttpError(400, "INVALID_INPUT");
    }
    result.gameType = (body.gameType ?? "LUCKY_WHEEL") as GameType;
  }

  if (body.probabilityMode !== undefined || !partial) {
    if (!["BY_WEIGHT", "BY_REMAINING_STOCK"].includes(String(body.probabilityMode ?? "BY_WEIGHT"))) {
      throw new HttpError(400, "INVALID_INPUT");
    }
    result.probabilityMode = (body.probabilityMode ?? "BY_WEIGHT") as GameProbabilityMode;
  }

  if (body.initialFreeTurns !== undefined) {
    result.initialFreeTurns = readInt(body.initialFreeTurns, 0, 100);
  } else if (!partial) {
    result.initialFreeTurns = 1;
  }

  if (body.dailyFreeTurns !== undefined) {
    result.dailyFreeTurns = readInt(body.dailyFreeTurns, 0, 100);
  } else if (!partial) {
    result.dailyFreeTurns = 1;
  }

  if (body.maxPlaysPerDay !== undefined) {
    result.maxPlaysPerDay =
      body.maxPlaysPerDay === null ? null : readInt(body.maxPlaysPerDay, 1, 1000);
  }

  if (body.turnPointCost !== undefined) {
    result.turnPointCost =
      body.turnPointCost === null ? null : readInt(body.turnPointCost, 1, 1_000_000);
  } else if (!partial) {
    result.turnPointCost = 100;
  }

  if (body.maxPointExchangePerDay !== undefined) {
    result.maxPointExchangePerDay =
      body.maxPointExchangePerDay === null ? null : readInt(body.maxPointExchangePerDay, 1, 1000);
  }

  if (body.pityThreshold !== undefined) {
    result.pityThreshold =
      body.pityThreshold === null ? null : readInt(body.pityThreshold, 1, 100);
  }

  if (body.floatingButtonEnabled !== undefined) {
    if (typeof body.floatingButtonEnabled !== "boolean") throw new HttpError(400, "INVALID_INPUT");
    result.floatingButtonEnabled = body.floatingButtonEnabled;
  } else if (!partial) {
    result.floatingButtonEnabled = true;
  }

  if (body.floatingButtonPosition !== undefined) {
    if (!["LEFT", "RIGHT"].includes(String(body.floatingButtonPosition))) {
      throw new HttpError(400, "INVALID_INPUT");
    }
    result.floatingButtonPosition = body.floatingButtonPosition as GameFloatingPosition;
  } else if (!partial) {
    result.floatingButtonPosition = "RIGHT";
  }

  if (body.floatingButtonLabel !== undefined) {
    if (body.floatingButtonLabel === null || body.floatingButtonLabel === "") {
      result.floatingButtonLabel = null;
    } else if (typeof body.floatingButtonLabel === "string" && body.floatingButtonLabel.trim().length <= 80) {
      result.floatingButtonLabel = body.floatingButtonLabel.trim();
    } else {
      throw new HttpError(400, "INVALID_INPUT");
    }
  }

  if (body.themeConfig !== undefined && body.themeConfig !== null) {
    if (typeof body.themeConfig !== "object" || Array.isArray(body.themeConfig)) {
      throw new HttpError(400, "INVALID_INPUT");
    }
    const rawTheme = body.themeConfig as Record<string, unknown>;
    const theme: Record<string, string | null> = {};
    if (rawTheme.primaryColor !== undefined) {
      if (typeof rawTheme.primaryColor !== "string" || !HEX_COLOR_REGEX.test(rawTheme.primaryColor)) {
        throw new HttpError(400, "INVALID_INPUT");
      }
      theme.primaryColor = rawTheme.primaryColor;
    }
    const bannerUrl = readOptionalSafeUrl(rawTheme.bannerImageUrl);
    if (bannerUrl !== undefined) theme.bannerImageUrl = bannerUrl;
    const floatingIconUrl = readOptionalSafeUrl(rawTheme.floatingIconUrl);
    if (floatingIconUrl !== undefined) theme.floatingIconUrl = floatingIconUrl;
    result.themeConfig = theme as Prisma.InputJsonValue;
  }

  if (body.isFeatured !== undefined) {
    if (typeof body.isFeatured !== "boolean") throw new HttpError(400, "INVALID_INPUT");
    result.isFeatured = body.isFeatured;
  } else if (!partial) {
    result.isFeatured = false;
  }

  if (body.startsAt !== undefined || !partial) {
    result.startsAt = readDate(body.startsAt);
  }
  if (body.endsAt !== undefined || !partial) {
    result.endsAt = readDate(body.endsAt);
  }
  if (result.startsAt && result.endsAt && result.endsAt <= result.startsAt) {
    throw new HttpError(400, "INVALID_DATE_RANGE");
  }

  return result;
}

export interface ValidatedPrizeInput {
  id?: number;
  sortOrder: number;
  label: string;
  colorHex: string;
  imageUrl: string | null;
  prizeType: GamePrizeType;
  pointsAmount: Prisma.Decimal | null;
  loyaltyRewardId: number | null;
  weight: number;
  virtualStock: number | null;
  maxAwards: number | null;
}

export function readPrizesInput(value: unknown): ValidatedPrizeInput[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, "INVALID_INPUT");
  }
  const raw = (value as Record<string, unknown>).prizes;
  if (!Array.isArray(raw) || raw.length < 2 || raw.length > 12) {
    throw new HttpError(400, "INVALID_PRIZE_COUNT");
  }

  const prizes: ValidatedPrizeInput[] = raw.map((item, index) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      throw new HttpError(400, "INVALID_INPUT");
    }
    const row = item as Record<string, unknown>;
    const id = row.id !== undefined && row.id !== null ? readGameCampaignId(row.id) : undefined;
    const sortOrder = row.sortOrder !== undefined ? readInt(row.sortOrder, 0, 100) : index;
    const label = typeof row.label === "string" ? row.label.trim() : "";
    if (!label || label.length > 120) throw new HttpError(400, "INVALID_INPUT");

    const prizeType = String(row.prizeType) as GamePrizeType;
    if (!["POINTS", "VOUCHER", "REWARD", "NO_PRIZE"].includes(prizeType)) {
      throw new HttpError(400, "INVALID_INPUT");
    }

    let pointsAmount: Prisma.Decimal | null = null;
    if (prizeType === "POINTS") {
      try {
        pointsAmount = new Prisma.Decimal(String(row.pointsAmount ?? ""));
      } catch {
        throw new HttpError(400, "INVALID_INPUT");
      }
      if (!pointsAmount.isFinite() || !pointsAmount.greaterThan(0)) {
        throw new HttpError(400, "INVALID_POINTS_AMOUNT");
      }
    }

    let loyaltyRewardId: number | null = null;
    if (prizeType === "VOUCHER" || prizeType === "REWARD") {
      if (typeof row.loyaltyRewardId !== "number" || !Number.isInteger(row.loyaltyRewardId) || row.loyaltyRewardId < 1) {
        throw new HttpError(400, "REWARD_REQUIRED_FOR_PRIZE");
      }
      loyaltyRewardId = row.loyaltyRewardId;
    }

    const weight = readInt(row.weight ?? 10, 0, 100_000);
    const virtualStock =
      row.virtualStock === undefined || row.virtualStock === null
        ? null
        : readInt(row.virtualStock, 0, 1_000_000);
    const maxAwards =
      row.maxAwards === undefined || row.maxAwards === null
        ? null
        : readInt(row.maxAwards, 0, 1_000_000);

    let colorHex = "#E11D48";
    if (row.colorHex !== undefined && row.colorHex !== null && row.colorHex !== "") {
      if (typeof row.colorHex !== "string" || !HEX_COLOR_REGEX.test(row.colorHex)) {
        throw new HttpError(400, "INVALID_INPUT");
      }
      colorHex = row.colorHex;
    }

    const imageUrl = readOptionalSafeUrl(row.imageUrl) ?? null;

    return {
      ...(id ? { id } : {}),
      sortOrder,
      label,
      colorHex,
      imageUrl,
      prizeType,
      pointsAmount,
      loyaltyRewardId,
      weight,
      virtualStock,
      maxAwards,
    };
  });

  if (prizes.every((p) => p.weight <= 0)) {
    throw new HttpError(400, "TOTAL_WEIGHT_MUST_BE_POSITIVE");
  }

  return prizes;
}

export function readExchangeInput(value: unknown): { turnsCount: number } {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new HttpError(400, "INVALID_INPUT");
  }
  const turnsCount = readInt((value as Record<string, unknown>).turnsCount, 1, 50);
  return { turnsCount };
}

export function readIdempotencyHeader(headerValue: string | undefined, body: unknown, scope: string) {
  const fromHeader = typeof headerValue === "string" ? headerValue.trim() : "";
  const fromBody =
    body && typeof body === "object" && typeof (body as Record<string, unknown>).idempotencyKey === "string"
      ? String((body as Record<string, unknown>).idempotencyKey).trim()
      : "";
  const key = fromHeader || fromBody;
  if (!key || key.length < 8 || key.length > 128) {
    throw new HttpError(400, "IDEMPOTENCY_KEY_REQUIRED");
  }
  const requestHash = createHash("sha256")
    .update(`${scope}:${JSON.stringify(body ?? {})}`)
    .digest("hex");
  return { idempotencyKey: key, requestHash };
}
