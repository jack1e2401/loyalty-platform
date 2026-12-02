import type { RequestHandler } from "express";
import { branchesService } from "./branches.service.js";
import { readBranchId, readCreateBranchInput, readUpdateBranchInput } from "./branches.validation.js";

export const listMerchantBranches: RequestHandler = async (_request, response) => {
  const branches = await branchesService.listMerchantBranches(response.locals.user.id);
  response.json({ branches });
};

export const createBranch: RequestHandler = async (request, response) => {
  const branch = await branchesService.createBranch(
    response.locals.user.id,
    readCreateBranchInput(request.body),
  );
  response.status(201).json({ branch });
};

export const updateBranch: RequestHandler = async (request, response) => {
  const branch = await branchesService.updateBranch(
    response.locals.user.id,
    readBranchId(Array.isArray(request.params.branchId) ? request.params.branchId[0] : request.params.branchId),
    readUpdateBranchInput(request.body),
  );
  response.json({ branch });
};

export const listPublicBranches: RequestHandler = async (request, response) => {
  const branches = await branchesService.listPublicBranches(String(request.params.slug ?? ""));
  response.json({ branches });
};
