import { Router } from "express";
import rateLimit from "express-rate-limit";
import { getAiStatus, testAiConnection } from "./service.js";

const router = Router();
router.get("/ai/status", (_req, res) => res.json({ data: getAiStatus() }));
router.post("/ai/test", rateLimit({ windowMs: 60000, limit: 3, keyGenerator: (req) => req.user.id }), async (_req, res, next) => {
  try { res.json({ data: await testAiConnection() }); } catch (error) { next(error); }
});
export default router;
