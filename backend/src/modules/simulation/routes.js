import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { uuidParam } from "../../utils/validators.js";
import { digitalTwin, history, latest, run, treatments } from "./controller.js";

const router = Router();
const runSchema = z.object({
  n: z.number().int().positive().max(5000).optional(),
  horizonDays: z.number().int().positive().max(365).optional(),
  stepHours: z.number().int().positive().max(24).optional(),
  treatment_codes: z.array(z.string().min(1)).max(12).optional(),
  treatmentCodes: z.array(z.string().min(1)).max(12).optional()
}).default({});

router.get("/patients/:id/simulation/digital-twin", validate({ params: uuidParam }), digitalTwin);
router.get("/patients/:id/simulation/treatments", validate({ params: uuidParam }), treatments);
router.get("/patients/:id/simulation/latest", validate({ params: uuidParam }), latest);
router.post("/patients/:id/simulation/run", validate({ params: uuidParam, body: runSchema }), run);
router.get("/patients/:id/simulation/history", validate({ params: uuidParam }), history);

export default router;
