import { Router } from "express";
import { authenticate, authorizeRoles } from "../../../middleware/auth.middleware";
import {
  createRole,
  deleteRole,
  listPermissions,
  listRoles,
  updateRole,
} from "../controllers/role.controller";

const router = Router();

router.use(authenticate, authorizeRoles("ADMIN"));

router.get("/", listRoles);
router.get("/permissions", listPermissions);
router.post("/", createRole);
router.patch("/:id", updateRole);
router.delete("/:id", deleteRole);

export default router;
