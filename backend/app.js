import cors from "cors";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { env } from "./src/config/env.js";
import { errorHandler, notFound } from "./src/middleware/errorHandler.js";
import { authMiddleware } from "./src/middleware/auth.js";
import authRoutes from "./src/modules/auth/routes.js";
import patientRoutes from "./src/modules/patients/routes.js";
import examRoutes from "./src/modules/exams/routes.js";
import biomarkerRoutes from "./src/modules/biomarkers/routes.js";
import simulationRoutes from "./src/modules/simulation/routes.js";
import alertRoutes from "./src/modules/alerts/routes.js";
import therapyRoutes from "./src/modules/therapies/routes.js";
import documentRoutes from "./src/modules/documents/routes.js";

export const app = express();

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
    return callback(new Error("Origem nao permitida pelo CORS"));
  },
  credentials: true
}));
app.use(express.json({ limit: "10mb" }));
app.use(rateLimit({ windowMs: 60_000, limit: 100, standardHeaders: true, legacyHeaders: false }));

app.get("/health", (_req, res) => res.json({ data: { ok: true } }));
app.use("/api/auth", authRoutes);
app.use("/api", authMiddleware, patientRoutes);
app.use("/api", authMiddleware, examRoutes);
app.use("/api", authMiddleware, biomarkerRoutes);
app.use("/api", authMiddleware, simulationRoutes);
app.use("/api", authMiddleware, alertRoutes);
app.use("/api", authMiddleware, therapyRoutes);
app.use("/api", authMiddleware, documentRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
