import type { RequestHandler } from "express";
import { PERMISSION_MATRIX } from "./rbac.permissions.js";
import { rbacService } from "./rbac.service.js";
import {
  readCreateStaffInput,
  readGroupIdParam,
  readResetPasswordInput,
  readRoleGroupInput,
  readStaffIdParam,
  readUpdateStaffInput,
} from "./rbac.validation.js";

export const getPermissionMatrix: RequestHandler = (_request, response) => {
  response.json({ matrix: PERMISSION_MATRIX });
};

export const listRoleGroups: RequestHandler = async (_request, response) => {
  const roleGroups = await rbacService.listRoleGroups(response.locals.user.id);
  response.json({ roleGroups });
};

export const createRoleGroup: RequestHandler = async (request, response) => {
  const roleGroup = await rbacService.createRoleGroup(
    response.locals.user.id,
    readRoleGroupInput(request.body),
  );
  response.status(201).json({ roleGroup });
};

function paramString(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export const updateRoleGroup: RequestHandler = async (request, response) => {
  const roleGroup = await rbacService.updateRoleGroup(
    response.locals.user.id,
    readGroupIdParam(paramString(request.params.groupId)),
    readRoleGroupInput(request.body),
  );
  response.json({ roleGroup });
};

export const deleteRoleGroup: RequestHandler = async (request, response) => {
  await rbacService.deleteRoleGroup(
    response.locals.user.id,
    readGroupIdParam(paramString(request.params.groupId)),
  );
  response.status(204).end();
};

export const listStaff: RequestHandler = async (_request, response) => {
  const staff = await rbacService.listStaff(response.locals.user.id);
  response.json({ staff });
};

export const createStaff: RequestHandler = async (request, response) => {
  const member = await rbacService.createStaff(
    response.locals.user.id,
    readCreateStaffInput(request.body),
  );
  response.status(201).json({ staff: member });
};

export const updateStaff: RequestHandler = async (request, response) => {
  const member = await rbacService.updateStaff(
    response.locals.user.id,
    readStaffIdParam(paramString(request.params.staffId)),
    readUpdateStaffInput(request.body),
  );
  response.json({ staff: member });
};

export const resetStaffPassword: RequestHandler = async (request, response) => {
  await rbacService.resetStaffPassword(
    response.locals.user.id,
    readStaffIdParam(paramString(request.params.staffId)),
    readResetPasswordInput(request.body),
  );
  response.status(204).end();
};
