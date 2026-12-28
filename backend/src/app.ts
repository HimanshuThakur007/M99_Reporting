import express from "express";
import cors from "cors";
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
import { errorMiddleware } from "./middleware/error.middleware";
import {
  securityHeadersMiddleware,
  gzipJsonMiddleware,
  createRateLimiter,
} from "./middleware/security.middleware";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(securityHeadersMiddleware);
app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(gzipJsonMiddleware);

const authLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 300 });
const apiLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2000 });

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/users", apiLimiter, userRoutes);
app.use("/api/roles", apiLimiter, roleRoutes);
app.use("/api/reports", apiLimiter, reportRoutes);
app.use("/api/sync", syncRoutes);
app.use("/api/stock", stockRoutes);
app.use("/api/external-server", serverStatusRoutes);
app.use("/api/agg-sale-month", aggSaleMonthRoutes);
app.use("/api/agg-sale-day", aggSaleDayRoutes);
app.use("/api/oracle-item-master", oracleItemMasterRoutes);
app.use("/api/api-catalog", apiCatalogRoutes);
app.use("/api-catalog", apiCatalogRoutes);

// Direct mounts for backward compatibility
app.use("/agg-sale-month", aggSaleMonthRoutes);
app.use("/agg-sale-day", aggSaleDayRoutes);
app.use("/oracle-item-master", oracleItemMasterRoutes);
app.use("/stock", stockRoutes);
app.use("/reports", reportRoutes);
app.use("/api", reportRoutes);
app.use("/", reportRoutes);

app.use(errorMiddleware);

export default app;

