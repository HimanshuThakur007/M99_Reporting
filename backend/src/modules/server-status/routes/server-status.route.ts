import { Router } from "express";
import { authenticate, authorizeRoles } from "../../../middleware/auth.middleware";
import {
  getServerStatus,
  getDatabaseTables,
  getTableDetails,
  testCustomConnection,
} from "../controllers/server-status.controller";

const router = Router();

router.use(authenticate, authorizeRoles("ADMIN"));

// Connection health check & server status
router.get("/status", getServerStatus);

// Test custom host/port/credentials connection
router.post("/test-connection", testCustomConnection);

// Database tables overview
router.get("/:database/tables", getDatabaseTables);

// Table details & sample data preview
router.get("/:database/tables/:tableName", getTableDetails);

export default router;
