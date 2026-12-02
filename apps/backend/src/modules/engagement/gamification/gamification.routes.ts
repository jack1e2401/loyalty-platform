import { Router } from "express";
import { authenticate, requirePermission, requireRole } from "../../../middleware/auth.js";
import {
  createCampaign,
  dryRunCampaign,
  exchangeTurns,
  getCampaign,
  getMemberGameState,
  listCampaignLogs,
  listCampaigns,
  listMemberGameHistory,
  listPublicGames,
  playGame,
  replaceCampaignPrizes,
  setCampaignStatus,
  updateCampaign,
} from "./gamification.controller.js";

export const merchantGamificationRoutes = Router();
merchantGamificationRoutes.use(authenticate, requireRole("MERCHANT"));
merchantGamificationRoutes.get("/campaigns", requirePermission("engagement.view", "engagement.write"), listCampaigns);
merchantGamificationRoutes.post("/campaigns", requirePermission("engagement.write"), createCampaign);
merchantGamificationRoutes.get("/campaigns/:campaignId", requirePermission("engagement.view", "engagement.write"), getCampaign);
merchantGamificationRoutes.patch("/campaigns/:campaignId", requirePermission("engagement.write"), updateCampaign);
merchantGamificationRoutes.put("/campaigns/:campaignId/prizes", requirePermission("engagement.write"), replaceCampaignPrizes);
merchantGamificationRoutes.patch("/campaigns/:campaignId/status", requirePermission("engagement.toggle", "engagement.write"), setCampaignStatus);
merchantGamificationRoutes.post("/campaigns/:campaignId/dry-run", requirePermission("engagement.view", "engagement.write"), dryRunCampaign);
merchantGamificationRoutes.get("/campaigns/:campaignId/logs", requirePermission("engagement.view", "engagement.write"), listCampaignLogs);

export const publicGamificationRoutes = Router();
publicGamificationRoutes.get("/:slug/gamification", listPublicGames);

export const memberGamificationRoutes = Router();
memberGamificationRoutes.use(authenticate, requireRole("MEMBER"));
memberGamificationRoutes.get("/stores/:slug/gamification/:campaignId/state", getMemberGameState);
memberGamificationRoutes.post("/stores/:slug/gamification/:campaignId/exchange-turns", exchangeTurns);
memberGamificationRoutes.post("/stores/:slug/gamification/:campaignId/play", playGame);
memberGamificationRoutes.get("/stores/:slug/gamification/:campaignId/history", listMemberGameHistory);
