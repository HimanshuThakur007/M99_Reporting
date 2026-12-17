import { Response } from "express";
import { ZodError } from "zod";
import { AuthenticatedRequest } from "../../../middleware/auth.middleware";
import * as userService from "../services/user.service";
import { createUserSchema, updateUserSchema } from "../schemas/user.schema";

export const listUsers = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : undefined;
    const role = typeof req.query.role === "string" ? req.query.role : undefined;
    const users = await userService.getUsers({ search, role });

    res.status(200).json({
      success: true,
      message: "Users fetched successfully",
      data: users,
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch users",
    });
  }
};

export const createUser = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const validated = createUserSchema.parse(req.body);
    const result = await userService.createUser(validated);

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
      message: error.message || "Failed to create user",
    });
  }
};

export const updateUser = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ success: false, message: "Invalid user ID" });
      return;
    }

    const validated = updateUserSchema.parse(req.body);
    const result = await userService.updateUser(targetId, req.user!.id, validated);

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
      message: error.message || "Failed to update user",
    });
  }
};

export const deleteUser = async (req: AuthenticatedRequest, res: Response) => {
  try {
    const targetId = Number(req.params.id);
    if (!Number.isInteger(targetId) || targetId <= 0) {
      res.status(400).json({ success: false, message: "Invalid user ID" });
      return;
    }

    const result = await userService.deleteUser(targetId, req.user!.id);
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
      message: error.message || "Failed to delete user",
    });
  }
};
