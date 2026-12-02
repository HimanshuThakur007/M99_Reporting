import { Request, Response } from "express";
import * as authService from "../services/auth.service";
import { registerSchema, loginSchema } from "../schemas/auth.schema";
import { ZodError } from "zod";

export const register = async (req: Request, res: Response) => {
  try {
    const validatedData = registerSchema.parse(req.body);
    const data = await authService.register(validatedData);

    if (!data.success) {
      res.status(400).json(data);
      return;
    }

    res.status(201).json(data);
  } catch (error: any) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: "Validation error",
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
    const data = await authService.login(validatedData);

    if (!data.success) {
      res.status(401).json(data);
      return;
    }

    res.status(200).json(data);
  } catch (error: any) {
    if (error instanceof ZodError) {
      res.status(400).json({
        success: false,
        message: "Validation error",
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
