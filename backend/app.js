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

export const app = express();

app.use(helmet());
app.use(cors({ origin: env.CORS_ORIGIN, credentials: true }));
app.use(express.json({ limit: "1mb" }));
app.use(rateLimit({ windowMs: 60_000, limit: 100, standardHeaders: true, legacyHeaders: false }));

app.get("/health", (_req, res) => res.json({ data: { ok: true } }));
app.use("/api/auth", authRoutes);
app.use("/api", authMiddleware, patientRoutes);
app.use("/api", authMiddleware, examRoutes);
app.use("/api", authMiddleware, biomarkerRoutes);
app.use("/api", authMiddleware, simulationRoutes);
app.use("/api", authMiddleware, alertRoutes);
app.use("/api", authMiddleware, therapyRoutes);
app.use(notFound);
app.use(errorHandler);

export default app;
