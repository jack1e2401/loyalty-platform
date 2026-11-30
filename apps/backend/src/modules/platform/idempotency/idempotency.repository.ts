import type { IdempotencyScope, Prisma, PrismaClient } from "../../../generated/prisma/client.js";
import { HttpError } from "../../../lib/http-error.js";
import { prisma } from "../../../lib/prisma.js";

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface IdempotencyLookupInput {
  scope: IdempotencyScope;
  merchantId?: number;
  actorId: number;
  idempotencyKey: string;
  requestHash: string;
}

export interface RecordIdempotencyInput extends IdempotencyLookupInput {
  route?: string;
  resourceType: string;
  resourceId: number;
  responsePayload?: Prisma.InputJsonValue;
}

/** Shared Platform repository for request-level idempotency across Commerce, Loyalty, and Engagement. */
export const idempotencyRepository = {
  async findMatching(input: IdempotencyLookupInput, db: DbClient = prisma) {
    const existing = await db.idempotencyRecord.findUnique({
      where: {
        scope_merchantId_actorId_idempotencyKey: {
          scope: input.scope,
          merchantId: input.merchantId ?? 0,
          actorId: input.actorId,
          idempotencyKey: input.idempotencyKey,
        },
      },
    });
    if (!existing) return null;
    if (existing.requestHash !== input.requestHash) {
      throw new HttpError(409, "IDEMPOTENCY_KEY_CONFLICT");
    }
    return existing;
  },

  async create(input: RecordIdempotencyInput, db: DbClient = prisma) {
    return db.idempotencyRecord.create({
      data: {
        scope: input.scope,
        merchantId: input.merchantId ?? 0,
        actorId: input.actorId,
        route: input.route ?? null,
        idempotencyKey: input.idempotencyKey,
        requestHash: input.requestHash,
        resourceType: input.resourceType,
        resourceId: input.resourceId,
        ...(input.responsePayload !== undefined ? { responsePayload: input.responsePayload } : {}),
      },
    });
  },
};
