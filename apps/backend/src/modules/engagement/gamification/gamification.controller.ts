import type { RequestHandler } from "express";
import type { GameCampaignStatus } from "../../../generated/prisma/enums.js";
import { HttpError } from "../../../lib/http-error.js";
import { gamificationService } from "./gamification.service.js";
import {
  readCampaignInput,
  readExchangeInput,
  readGameCampaignId,
  readIdempotencyHeader,
  readPrizesInput,
} from "./gamification.validation.js";

export const listCampaigns: RequestHandler = async (req, res) => {
  res.json(await gamificationService.listMerchant(res.locals.user.id, req.query));
};

export const createCampaign: RequestHandler = async (req, res) => {
  const input = readCampaignInput(req.body, false);
  res.status(201).json(await gamificationService.createMerchant(res.locals.user.id, input));
};

export const getCampaign: RequestHandler = async (req, res) => {
  res.json(await gamificationService.detailMerchant(res.locals.user.id, readGameCampaignId(req.params.campaignId)));
};

export const updateCampaign: RequestHandler = async (req, res) => {
  const patch = readCampaignInput(req.body, true);
  res.json(await gamificationService.updateMerchant(res.locals.user.id, readGameCampaignId(req.params.campaignId), patch));
};

export const replaceCampaignPrizes: RequestHandler = async (req, res) => {
  const prizes = readPrizesInput(req.body);
  res.json(await gamificationService.replacePrizes(res.locals.user.id, readGameCampaignId(req.params.campaignId), prizes));
};

export const setCampaignStatus: RequestHandler = async (req, res) => {
  const status = String((req.body as Record<string, unknown>)?.status ?? "") as GameCampaignStatus;
  if (!["ACTIVE", "PAUSED", "ENDED"].includes(status)) throw new HttpError(400, "INVALID_INPUT");
  res.json(await gamificationService.setStatus(res.locals.user.id, readGameCampaignId(req.params.campaignId), status));
};

export const dryRunCampaign: RequestHandler = async (req, res) => {
  res.json(await gamificationService.dryRun(res.locals.user.id, readGameCampaignId(req.params.campaignId)));
};

export const listCampaignLogs: RequestHandler = async (req, res) => {
  res.json(await gamificationService.listLogs(res.locals.user.id, readGameCampaignId(req.params.campaignId), req.query));
};

export const listPublicGames: RequestHandler = async (req, res) => {
  res.json(await gamificationService.listPublic(String(req.params.slug)));
};

export const getMemberGameState: RequestHandler = async (req, res) => {
  res.json(
    await gamificationService.getMemberState(
      res.locals.user.id,
      String(req.params.slug),
      readGameCampaignId(req.params.campaignId),
    ),
  );
};

export const exchangeTurns: RequestHandler = async (req, res) => {
  const { turnsCount } = readExchangeInput(req.body);
  const campaignId = readGameCampaignId(req.params.campaignId);
  const { idempotencyKey, requestHash } = readIdempotencyHeader(
    req.header("idempotency-key"),
    req.body,
    `exchange:${res.locals.user.id}:${campaignId}:${turnsCount}`,
  );
  res.json(
    await gamificationService.exchangeTurns(
      res.locals.user.id,
      String(req.params.slug),
      campaignId,
      turnsCount,
      idempotencyKey,
      requestHash,
    ),
  );
};

export const playGame: RequestHandler = async (req, res) => {
  const campaignId = readGameCampaignId(req.params.campaignId);
  const { idempotencyKey, requestHash } = readIdempotencyHeader(
    req.header("idempotency-key"),
    req.body,
    `play:${res.locals.user.id}:${campaignId}`,
  );
  res.json(
    await gamificationService.play(
      res.locals.user.id,
      String(req.params.slug),
      campaignId,
      idempotencyKey,
      requestHash,
    ),
  );
};

export const listMemberGameHistory: RequestHandler = async (req, res) => {
  res.json(
    await gamificationService.memberHistory(
      res.locals.user.id,
      String(req.params.slug),
      readGameCampaignId(req.params.campaignId),
      req.query,
    ),
  );
};
