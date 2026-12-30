import { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import * as authRepository from "../modules/auth/repositories/auth.repository";
import {
  JwtUserPayload,
  UserRole,
} from "../modules/auth/types/auth.types";
import { isTokenRevoked } from "../modules/auth/utils/tokenBlacklist";
import { getAuthCookie } from "../modules/auth/utils/authCookie";

export interface AuthenticatedRequest extends Request {
  user?: {
    id: number;
    email: string;
    name: string;
    role: UserRole;
    branchCode: number | null;
    department: string | null;
  };
}

export function extractAuthToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice(7).trim();
    if (token.length > 0) return token;
  }
  return getAuthCookie(req);
}

export const authenticate = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const token = extractAuthToken(req);
    if (!token) {
      res.status(401).json({
        success: false,
        message: "Authentication required. Please sign in.",
      });
      return;
    }

    if (await isTokenRevoked(token)) {
      res.status(401).json({
        success: false,
        message: "Session has been signed out. Please sign in again.",
      });
      return;
    }

    let decoded: JwtUserPayload;
    try {
      decoded = jwt.verify(token, env.JWT_SECRET) as JwtUserPayload;
    } catch {
      res.status(401).json({
        success: false,
        message: "Session expired or invalid token. Please sign in again.",
      });
      return;
    }

    const user = await authRepository.findUserById(decoded.id);
    if (!user) {
      res.status(401).json({
        success: false,
        message: "User account no longer exists.",
      });
      return;
    }

    if (!user.isActive) {
      res.status(403).json({
        success: false,
        message: "Your account is deactivated. Contact an administrator.",
      });
      return;
    }

    const role: UserRole = String(user.role || "STORE_USER").toUpperCase();
    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      role,
      branchCode: user.branchCode ?? null,
      department: user.department ?? null,
    };

    next();
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Authentication verification failed",
    });
  }
};

export const optionalAuthenticate = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction,
) => {
  try {
    const token = extractAuthToken(req);
    if (!token || (await isTokenRevoked(token))) {
      next();
      return;
    }

    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtUserPayload;
    const user = await authRepository.findUserById(decoded.id);
    if (user && user.isActive) {
      req.user = {
        id: user.id,
        email: user.email,
        name: user.name,
        role: String(user.role || "STORE_USER").toUpperCase(),
        branchCode: user.branchCode ?? null,
        department: user.department ?? null,
      };
    }
  } catch {
    // Ignore invalid/expired token on optional auth
  }
  next();
};

export const authorizeRoles = (...allowedRoles: UserRole[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(" or ")}.`,
      });
      return;
    }

    next();
  };
};
