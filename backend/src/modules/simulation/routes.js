import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { uuidParam } from "../../utils/validators.js";
import { history, latest, run } from "./controller.js";

const router = Router();
const runSchema = z.object({
  n: z.number().int().positive().max(5000).optional(),
  horizonDays: z.number().int().positive().max(365).optional(),
  stepHours: z.number().int().positive().max(24).optional()
}).default({});

router.get("/patients/:id/simulation/latest", validate({ params: uuidParam }), latest);
router.post("/patients/:id/simulation/run", validate({ params: uuidParam, body: runSchema }), run);
router.get("/patients/:id/simulation/history", validate({ params: uuidParam }), history);

export default router;
