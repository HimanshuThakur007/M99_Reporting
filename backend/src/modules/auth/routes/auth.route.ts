import { Router } from "express";
import {
  changePassword,
  getRoles,
  login,
  logout,
  me,
  register,
} from "../controllers/auth.controller";
import { authenticate, authorizeRoles } from "../../../middleware/auth.middleware";

const router = Router();

router.post("/register", authenticate, authorizeRoles("ADMIN"), register);
router.post("/login", login);
router.get("/roles", getRoles);

// Protected session routes
router.get("/me", authenticate, me);
router.post("/change-password", authenticate, changePassword);
router.post("/logout", logout);

export default router;
