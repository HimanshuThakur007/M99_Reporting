import { Router } from "express";
import {
  getApiCatalogHandler,
  syncApiCatalogHandler,
} from "../controllers/api-catalog.controller";

const router = Router();

router.get("/", getApiCatalogHandler);
router.post("/sync", syncApiCatalogHandler);

export default router;
