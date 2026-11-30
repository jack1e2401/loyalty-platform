import { Router } from "express";
import { authenticate, requireRole } from "../../../middleware/auth.js";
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
merchantGamificationRoutes.get("/campaigns", listCampaigns);
merchantGamificationRoutes.post("/campaigns", createCampaign);
merchantGamificationRoutes.get("/campaigns/:campaignId", getCampaign);
merchantGamificationRoutes.patch("/campaigns/:campaignId", updateCampaign);
merchantGamificationRoutes.put("/campaigns/:campaignId/prizes", replaceCampaignPrizes);
merchantGamificationRoutes.patch("/campaigns/:campaignId/status", setCampaignStatus);
merchantGamificationRoutes.post("/campaigns/:campaignId/dry-run", dryRunCampaign);
merchantGamificationRoutes.get("/campaigns/:campaignId/logs", listCampaignLogs);

export const publicGamificationRoutes = Router();
publicGamificationRoutes.get("/:slug/gamification", listPublicGames);

export const memberGamificationRoutes = Router();
memberGamificationRoutes.use(authenticate, requireRole("MEMBER"));
memberGamificationRoutes.get("/stores/:slug/gamification/:campaignId/state", getMemberGameState);
memberGamificationRoutes.post("/stores/:slug/gamification/:campaignId/exchange-turns", exchangeTurns);
memberGamificationRoutes.post("/stores/:slug/gamification/:campaignId/play", playGame);
memberGamificationRoutes.get("/stores/:slug/gamification/:campaignId/history", listMemberGameHistory);
