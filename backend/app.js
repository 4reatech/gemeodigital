import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import fs from "node:fs";
import path from "node:path";
import db from "./src/config/db.js";
import { env } from "./src/config/env.js";
import { errorHandler, notFound } from "./src/middleware/errorHandler.js";
import { authMiddleware } from "./src/middleware/auth.js";
import { publicDemoGuard } from "./src/middleware/publicDemoGuard.js";
import authRoutes from "./src/modules/auth/routes.js";
import patientRoutes from "./src/modules/patients/routes.js";
import examRoutes from "./src/modules/exams/routes.js";
import biomarkerRoutes from "./src/modules/biomarkers/routes.js";
import simulationRoutes from "./src/modules/simulation/routes.js";
import alertRoutes from "./src/modules/alerts/routes.js";
import therapyRoutes from "./src/modules/therapies/routes.js";
import documentRoutes from "./src/modules/documents/routes.js";
import professionalRoutes from "./src/modules/professionals/routes.js";
import appointmentRoutes from "./src/modules/appointments/routes.js";
import timelineRoutes from "./src/modules/timeline/routes.js";
import reportRoutes from "./src/modules/reports/routes.js";
import aiRoutes from "./src/modules/ai/routes.js";

export const app = express();

if (env.TRUST_PROXY) app.set("trust proxy", 1);

const allowedOrigins = new Set(
  env.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean)
);

if (env.NODE_ENV === "development") {
  allowedOrigins.add("http://localhost:5173");
  allowedOrigins.add("http://127.0.0.1:5173");
}

app.use(helmet());
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new Error("Origem não permitida pelo CORS"));
  },
  credentials: true
}));
app.use(express.json({ limit: "10mb" }));

function rateLimitHandler(code, message) {
  return (_req, res) => {
    res.status(429).json({ error: true, code, message, status: 429 });
  };
}

const authLimiter = rateLimit({
  windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
  limit: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  handler: rateLimitHandler("AUTH_RATE_LIMITED", "Muitas tentativas de autenticacao. Aguarde alguns minutos e tente novamente.")
});

const apiLimiter = rateLimit({
  windowMs: env.API_RATE_LIMIT_WINDOW_MS,
  limit: env.API_RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user.id,
  handler: rateLimitHandler("API_RATE_LIMITED", "Muitas solicitacoes em pouco tempo. Aguarde alguns segundos e tente novamente.")
});

app.get("/health/live", (_req, res) => res.json({ data: { ok: true } }));
app.get("/health", async (_req, res) => {
  try {
    await db.raw("select 1 as ready");
    res.json({ data: { ok: true, database: "ready", ai: env.AI_REQUIRED ? "required" : "optional" } });
  } catch {
    res.status(503).json({ error: true, code: "DATABASE_UNAVAILABLE", message: "Banco local indisponível", status: 503 });
  }
});
app.use("/api/auth", authLimiter, authRoutes);
app.use("/api", authMiddleware, apiLimiter, publicDemoGuard);
app.use("/api", patientRoutes);
app.use("/api", examRoutes);
app.use("/api", biomarkerRoutes);
app.use("/api", simulationRoutes);
app.use("/api", alertRoutes);
app.use("/api", therapyRoutes);
app.use("/api", documentRoutes);
app.use("/api", professionalRoutes);
app.use("/api", appointmentRoutes);
app.use("/api", timelineRoutes);
app.use("/api", reportRoutes);
app.use("/api", aiRoutes);

if (env.FRONTEND_DIST_PATH) {
  const frontendPath = path.resolve(env.FRONTEND_DIST_PATH);
  const indexPath = path.join(frontendPath, "index.html");
  if (fs.existsSync(indexPath)) {
    app.use(express.static(frontendPath, { index: false, maxAge: env.NODE_ENV === "production" ? "1h" : 0 }));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/") || req.path.startsWith("/health")) return next();
      return res.sendFile(indexPath);
    });
  }
}
app.use(notFound);
app.use(errorHandler);

export default app;
