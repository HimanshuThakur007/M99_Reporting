import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import * as authRepository from "../repositories/auth.repository";
import { env } from "../../../config/env";
import {
  ChangePasswordInput,
  LoginInput,
  RegisterInput,
} from "../schemas/auth.schema";
import { JwtUserPayload } from "../types/auth.types";

const TOKEN_EXPIRES_IN = "1d";

function signAuthToken(user: {
  id: number;
  email: string;
  role: string;
  branchCode: number | null;
}) {
  const payload: JwtUserPayload = {
    id: user.id,
    email: user.email,
    role: user.role,
    branchCode: user.branchCode ?? null,
  };
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: TOKEN_EXPIRES_IN });
}

async function resolveRolePermissions(roleCode: string) {
  const roleDef = await authRepository.findRoleByCode(roleCode);
  return {
    roleDefinition: roleDef,
    permissions: roleDef?.permissions ?? ["dashboard:view", "settings:view"],
  };
}

export const register = async (payload: RegisterInput) => {
  const { name, email, password, branchCode, department } = payload;

  const existingUser = await authRepository.findUserByEmail(email);
  if (existingUser) {
    return {
      success: false,
      statusCode: 409,
      message: "An account with this email already exists",
    };
  }

  const created = await authRepository.createUser({
    name,
    email,
    password,
    role: "STORE_USER",
    branchCode: branchCode ?? null,
    department: department ?? null,
    isActive: true,
  });

  const safeUser = authRepository.sanitizeUser(created);
  const token = signAuthToken(safeUser);
  const { permissions } = await resolveRolePermissions(safeUser.role);

  return {
    success: true,
    message: "Account registered successfully",
    data: {
      user: safeUser,
      token,
      expiresIn: TOKEN_EXPIRES_IN,
      permissions,
    },
  };
};

export const login = async (payload: LoginInput) => {
  const { email, password } = payload;

  const user = await authRepository.findUserByLoginIdentifier(email);
  if (!user) {
    return {
      success: false,
      statusCode: 401,
      message: "No account found with this username or email. Please check and try again.",
    };
  }

  if (!user.isActive) {
    return {
      success: false,
      statusCode: 403,
      message: "Your account has been deactivated. Contact an administrator.",
    };
  }

  const isBcryptHash = user.password.startsWith("$2");
  let isMatch = false;

  if (isBcryptHash) {
    isMatch = await bcrypt.compare(password, user.password);
    if (isMatch) {
      await authRepository.updatePassword(user.id, password);
    }
  } else {
    isMatch = user.password === password;
  }

  if (!isMatch) {
    return {
      success: false,
      statusCode: 401,
      message: "Incorrect password. Please check your password and try again.",
    };
  }

  const updated = await authRepository.updateLastLogin(user.id);
  const safeUser = authRepository.sanitizeUser(updated);
  const token = signAuthToken(safeUser);
  const { permissions } = await resolveRolePermissions(safeUser.role);

  return {
    success: true,
    message: "Login successful",
    data: {
      user: safeUser,
      token,
      expiresIn: TOKEN_EXPIRES_IN,
      permissions,
    },
    token,
  };
};

export const getCurrentUser = async (userId: number) => {
  const user = await authRepository.findUserById(userId);
  if (!user) {
    return {
      success: false,
      statusCode: 404,
      message: "User not found",
    };
  }

  if (!user.isActive) {
    return {
      success: false,
      statusCode: 403,
      message: "Account is deactivated",
    };
  }

  const safeUser = authRepository.sanitizeUser(user);
  const { permissions, roleDefinition } = await resolveRolePermissions(
    safeUser.role,
  );

  return {
    success: true,
    message: "Session verified",
    data: {
      user: safeUser,
      permissions,
      roleDefinition,
    },
  };
};

export const changePassword = async (
  userId: number,
  payload: ChangePasswordInput,
) => {
  const user = await authRepository.findUserById(userId);
  if (!user) {
    return {
      success: false,
      statusCode: 404,
      message: "User not found",
    };
  }

  const isBcryptHash = user.password.startsWith("$2");
  const isMatch = isBcryptHash
    ? await bcrypt.compare(payload.currentPassword, user.password)
    : user.password === payload.currentPassword;

  if (!isMatch) {
    return {
      success: false,
      statusCode: 400,
      message: "Current password is incorrect",
    };
  }

  await authRepository.updatePassword(user.id, payload.newPassword);

  return {
    success: true,
    message: "Password updated successfully",
  };
};

export const getRolesCatalog = async () => {
  return authRepository.listRoles();
};
