import type { RequestHandler } from "express";
import { getMerchantOverview } from "./merchant.overview.js";
import { merchantService } from "./merchant.service.js";

export const getOwnStore: RequestHandler = async (_request, response) => {
  const merchant = await merchantService.getOwnStore(response.locals.user.id);
  response.json({ merchant });
};

export const getOverview: RequestHandler = async (_request, response) => {
  response.json(await getMerchantOverview(response.locals.user.id));
};
