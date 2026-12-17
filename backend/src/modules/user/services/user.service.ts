import * as userRepository from "../repositories/user.repository";
import * as authRepository from "../../auth/repositories/auth.repository";
import { CreateUserInput, UpdateUserInput } from "../schemas/user.schema";

export const getUsers = async (filters?: { search?: string; role?: string }) => {
  return userRepository.listUsers(filters);
};

export const createUser = async (payload: CreateUserInput) => {
  const existing = await userRepository.findByEmail(payload.email);
  if (existing) {
    return {
      success: false,
      statusCode: 409,
      message: "A user with this email already exists",
    };
  }

  const roleExists = await authRepository.findRoleByCode(payload.role);
  if (!roleExists) {
    return {
      success: false,
      statusCode: 400,
      message: `Invalid role "${payload.role}".`,
    };
  }

  const user = await userRepository.createUser({
    name: payload.name,
    email: payload.email,
    password: payload.password,
    role: payload.role,
    isActive: payload.isActive ?? true,
    branchCode: payload.branchCode ?? null,
    department: payload.department ?? null,
  });

  return {
    success: true,
    message: "User created successfully",
    data: user,
  };
};

export const updateUser = async (
  targetId: number,
  actorId: number,
  payload: UpdateUserInput,
) => {
  const existing = await userRepository.findById(targetId);
  if (!existing) {
    return {
      success: false,
      statusCode: 404,
      message: "User not found",
    };
  }

  if (targetId === actorId) {
    if (payload.isActive === false) {
      return {
        success: false,
        statusCode: 400,
        message: "You cannot deactivate your own account",
      };
    }
    if (payload.role && payload.role !== existing.role) {
      return {
        success: false,
        statusCode: 400,
        message: "You cannot change your own role",
      };
    }
  }

  const updateData: any = {};
  if (payload.name !== undefined) updateData.name = payload.name;
  if (payload.email !== undefined && payload.email !== existing.email) {
    const emailTaken = await userRepository.findByEmail(payload.email);
    if (emailTaken && emailTaken.id !== targetId) {
      return {
        success: false,
        statusCode: 409,
        message: "Another user with this email already exists",
      };
    }
    updateData.email = payload.email;
  }
  if (payload.role !== undefined) {
    const roleExists = await authRepository.findRoleByCode(payload.role);
    if (!roleExists) {
      return {
        success: false,
        statusCode: 400,
        message: `Invalid role "${payload.role}".`,
      };
    }
    updateData.role = roleExists.code;
  }
  if (payload.isActive !== undefined) updateData.isActive = payload.isActive;
  if (payload.branchCode !== undefined) updateData.branchCode = payload.branchCode;
  if (payload.department !== undefined) updateData.department = payload.department;
  if (payload.password) {
    updateData.password = payload.password;
  }

  const updated = await userRepository.updateUser(targetId, updateData);
  return {
    success: true,
    message: "User updated successfully",
    data: updated,
  };
};

export const deleteUser = async (targetId: number, actorId: number) => {
  if (targetId === actorId) {
    return {
      success: false,
      statusCode: 400,
      message: "You cannot delete your own account",
    };
  }

  const existing = await userRepository.findById(targetId);
  if (!existing) {
    return {
      success: false,
      statusCode: 404,
      message: "User not found",
    };
  }

  await userRepository.deleteUser(targetId);
  return {
    success: true,
    message: "User deleted successfully",
  };
};
