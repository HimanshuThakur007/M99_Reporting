import { Response } from "express";
import { ZodError } from "zod";
import { AuthenticatedRequest } from "../../../middleware/auth.middleware";
import { createRoleSchema, updateRoleSchema } from "../schemas/role.schema";
import * as roleService from "../services/role.service";

export const listRoles = async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const roles = await roleService.listRolesWithCounts();
    res.status(200).json({
      success: true,
      message: "Roles fetched successfully",
      data: roles,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch roles",
    });
  }
};

export const listPermissions = async (_req: AuthenticatedRequest, res: Response) => {
  res.status(200).json({
    success: true,
    message: "Permissions catalog fetched successfully",
    data: roleService.PERMISSION_CATALOG,
  });
};

export const createRole = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const validated = createRoleSchema.parse(req.body);
    const result = await roleService.createRole(validated);
    if (!result.success) {
      res.status(result.statusCode || 400).json({
        success: false,
        message: result.message,
      });
      return;
    }
    res.status(201).json(result);
  } catch (error: any) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: error.issues[0]?.message || "Validation error",
        errors: error.issues,
      });
      return;
    }
    res.status(500).json({
      success: false,
      message: error.message || "Failed to create role",
    });
  }
};

export const updateRole = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ success: false, message: "Invalid role ID" });
      return;
    }
    const validated = updateRoleSchema.parse(req.body);
    const result = await roleService.updateRole(id, validated);
    if (!result.success) {
      res.status(result.statusCode || 400).json({
        success: false,
        message: result.message,
      });
      return;
    }
    res.status(200).json(result);
  } catch (error: any) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: error.issues[0]?.message || "Validation error",
        errors: error.issues,
      });
      return;
    }
    res.status(500).json({
      success: false,
      message: error.message || "Failed to update role",
    });
  }
};

export const deleteRole = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ success: false, message: "Invalid role ID" });
      return;
    }
    const result = await roleService.deleteRole(id);
    if (!result.success) {
      res.status(result.statusCode || 400).json({
        success: false,
        message: result.message,
      });
      return;
    }
    res.status(200).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to delete role",
    });
  }
};
