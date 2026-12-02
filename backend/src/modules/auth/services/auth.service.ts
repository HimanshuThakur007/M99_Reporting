import * as authRepository from "../repositories/auth.repository";
import jwt from "jsonwebtoken";
import { env } from "../../../config/env";

export const register = async (payload: any) => {
  const { name, email, password } = payload;

  // Check if user already exists
  const existingUser = await authRepository.findUserByEmail(email);

  if (existingUser) {
    return {
      success: false,
      message: "User already exists",
    };
  }

  // Create user
  const user = await authRepository.createUser(name, email, password);

  return {
    success: true,
    message: "User registered successfully",
    data: user,
  };
};

export const login = async (payload: any) => {
  const { email, password } = payload;

  const user = await authRepository.findUserByEmail(email);

  if (!user || user.password !== password) {
    return {
      success: false,
      message: "Invalid email or password",
    };
  }

  // Generate a JWT token valid for 1 day
  const token = jwt.sign({ id: user.id, email: user.email }, env.JWT_SECRET, {
    expiresIn: "1d",
  });
  // console.log("Generated JWT Token:", token);
  return {
    success: true,
    message: "Login successful",
    data: user,
    token,
  };
};
