import { Router } from "express";
import authRoutes from "./modules/auth/routes/auth.route";
import userRoutes from "./modules/user/routes/user.route";
import roleRoutes from "./modules/role/routes/role.route";
import reportRoutes from "./modules/report/routes/report.route";
import syncRoutes from "./modules/sync/routes/sync.route";
import stockRoutes from "./modules/stock/routes/stock.route";
import serverStatusRoutes from "./modules/server-status/routes/server-status.route";
import aggSaleMonthRoutes from "./modules/agg-sale-month/routes/agg-sale-month.route";
import aggSaleDayRoutes from "./modules/agg-sale-day/routes/agg-sale-day.route";
import apiCatalogRoutes from "./modules/api-catalog/routes/api-catalog.route";
import oracleItemMasterRoutes from "./modules/oracle-item-master/routes/oracle-item-master.route";
import downloadRoutes from "./modules/download/download.route";

const router = Router();

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/roles", roleRoutes);
router.use("/reports", reportRoutes);
router.use("/sync", syncRoutes);
router.use("/stock", stockRoutes);
router.use("/external-server", serverStatusRoutes);
router.use("/agg-sale-month", aggSaleMonthRoutes);
router.use("/agg-sale-day", aggSaleDayRoutes);
router.use("/api-catalog", apiCatalogRoutes);
router.use("/oracle-item-master", oracleItemMasterRoutes);
router.use("/download", downloadRoutes);

export default router;
