import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { therapyParam, uuidParam } from "../../utils/validators.js";
import { bliss, create, cycle, index, types, weights } from "./controller.js";

const router = Router();

const therapySchema = z.object({
  therapy_type_id: z.string().uuid(),
  started_at: z.string().optional(),
  ended_at: z.string().optional(),
  is_active: z.boolean().default(true),
  individual_pkpd: z.record(z.any()).default({}),
  resistance_rho: z.number().min(0).default(0)
});

const cycleSchema = z.object({
  cycle_number: z.number().int().positive(),
  administered_at: z.string().optional(),
  planned_dose: z.number().positive(),
  administered_dose: z.number().min(0),
  metadata: z.record(z.any()).default({})
});

router.get("/therapy-types", types);
router.get("/patients/:id/therapies", validate({ params: uuidParam }), index);
router.post("/patients/:id/therapies", validate({ params: uuidParam, body: therapySchema }), create);
router.post("/patients/:id/therapies/:tid/cycle", validate({ params: therapyParam, body: cycleSchema }), cycle);
router.get("/patients/:id/therapies/weights", validate({ params: uuidParam }), weights);
router.get("/patients/:id/therapies/bliss", validate({ params: uuidParam }), bliss);

export default router;
