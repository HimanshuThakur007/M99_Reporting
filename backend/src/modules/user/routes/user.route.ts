import { Router } from "express";
import { authenticate, authorizeRoles } from "../../../middleware/auth.middleware";
import {
  createUser,
  deleteUser,
  listUsers,
  updateUser,
} from "../controllers/user.controller";

const router = Router();

// All user management endpoints require ADMIN role
router.use(authenticate, authorizeRoles("ADMIN"));

router.get("/", listUsers);
router.post("/", createUser);
router.patch("/:id", updateUser);
router.delete("/:id", deleteUser);

export default router;
