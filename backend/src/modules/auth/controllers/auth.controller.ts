import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import { ZodError } from "zod";
import * as authService from "../services/auth.service";
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
} from "../schemas/auth.schema";
import { AuthenticatedRequest, extractAuthToken } from "../../../middleware/auth.middleware";
import { revokeToken } from "../utils/tokenBlacklist";
import { clearAuthCookie, setAuthCookie } from "../utils/authCookie";

export const register = async (req: Request, res: Response) => {
  try {
    const validatedData = registerSchema.parse(req.body);
    const result = await authService.register(validatedData);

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
      message: error.message || "Internal server error",
    });
  }
};

export const login = async (req: Request, res: Response) => {
  try {
    const validatedData = loginSchema.parse(req.body);
    const result = await authService.login(validatedData);

    if (!result.success) {
      res.status(result.statusCode || 401).json({
        success: false,
        message: result.message,
      });
      return;
    }

    if (result.data?.token) {
      setAuthCookie(req, res, result.data.token);
    }

    res.status(200).json({
      success: result.success,
      message: result.message,
      data: result.data
        ? {
            user: result.data.user,
            permissions: result.data.permissions,
            expiresIn: result.data.expiresIn,
          }
        : undefined,
    });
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
      message: error.message || "Internal server error",
    });
  }
};

export const me = async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }
    const result = await authService.getCurrentUser(req.user.id);
    if (!result.success) {
      res.status(result.statusCode || 404).json({
        success: false,
        message: result.message,
      });
      return;
    }
    res.status(200).json(result);
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Internal server error",
    });
  }
};

export const changePassword = async (
  req: AuthenticatedRequest,
  res: Response,
) => {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }
    const validatedData = changePasswordSchema.parse(req.body);
    const result = await authService.changePassword(req.user.id, validatedData);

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
      message: error.message || "Internal server error",
    });
  }
};

export const logout = async (req: AuthenticatedRequest, res: Response) => {
  const token = extractAuthToken(req);
  if (token) {
    const decoded = jwt.decode(token) as { exp?: number } | null;
    await revokeToken(token, decoded?.exp);
  }
  clearAuthCookie(req, res);

  res.status(200).json({
    success: true,
    message: "Signed out successfully",
  });
};

export const getRoles = async (_req: Request, res: Response) => {
  try {
    const roles = await authService.getRolesCatalog();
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
