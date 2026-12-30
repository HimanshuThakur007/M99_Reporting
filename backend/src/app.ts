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
import downloadRoutes from "./modules/download/download.route";
import { errorMiddleware } from "./middleware/error.middleware";
import { env } from "./config/env";
import {
  securityHeadersMiddleware,
  gzipJsonMiddleware,
  createRateLimiter,
  createPersistentRateLimiter,
} from "./middleware/security.middleware";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(securityHeadersMiddleware);
if (env.NODE_ENV === "production" && env.CORS_ORIGINS.includes("*")) {
  console.warn(
    "[Security] CORS_ORIGINS includes '*' in production. Set explicit origin URLs in backend/.env.",
  );
}

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser / same-origin requests without an Origin header
      if (!origin) {
        callback(null, true);
        return;
      }
      if (env.CORS_ORIGINS.includes(origin)) {
        callback(null, true);
        return;
      }
      if (env.NODE_ENV !== "production" && env.CORS_ORIGINS.includes("*")) {
        callback(null, true);
        return;
      }
      callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(express.json({ limit: "2mb" }));
app.use(gzipJsonMiddleware);

const authLimiter = createPersistentRateLimiter({
  prefix: "auth",
  windowMs: 60_000,
  maxRequests: 120,
});
const apiLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2000 });

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api/users", apiLimiter, userRoutes);
app.use("/api/roles", apiLimiter, roleRoutes);
app.use("/api/reports", apiLimiter, reportRoutes);
app.use("/api/sync", apiLimiter, syncRoutes);
app.use("/api/stock", apiLimiter, stockRoutes);
app.use("/api/external-server", apiLimiter, serverStatusRoutes);
app.use("/api/agg-sale-month", apiLimiter, aggSaleMonthRoutes);
app.use("/api/agg-sale-day", apiLimiter, aggSaleDayRoutes);
app.use("/api/oracle-item-master", apiLimiter, oracleItemMasterRoutes);
app.use("/api/api-catalog", apiLimiter, apiCatalogRoutes);
app.use("/api-catalog", apiLimiter, apiCatalogRoutes);
app.use("/api/download", apiLimiter, downloadRoutes);
app.use("/download", apiLimiter, downloadRoutes);

// Direct mounts for backward compatibility
app.use("/agg-sale-month", apiLimiter, aggSaleMonthRoutes);
app.use("/agg-sale-day", apiLimiter, aggSaleDayRoutes);
app.use("/oracle-item-master", apiLimiter, oracleItemMasterRoutes);
app.use("/stock", apiLimiter, stockRoutes);
app.use("/reports", apiLimiter, reportRoutes);
app.use("/api", apiLimiter, reportRoutes);
app.use("/", apiLimiter, reportRoutes);

app.use(errorMiddleware);

export default app;

