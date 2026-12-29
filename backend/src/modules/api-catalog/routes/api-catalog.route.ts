import { Router } from "express";
import { authenticate, authorizeRoles } from "../../../middleware/auth.middleware";
import {
  getApiCatalogHandler,
  syncApiCatalogHandler,
} from "../controllers/api-catalog.controller";

const router = Router();

router.use(authenticate);

router.get("/", getApiCatalogHandler);
router.post("/sync", authorizeRoles("ADMIN"), syncApiCatalogHandler);

export default router;
