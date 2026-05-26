import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { paginationQuery, uuidParam } from "../../utils/validators.js";
import { create, index, show, state, summary, update } from "./controller.js";

const router = Router();

const patientSchema = z.object({
  name: z.string().min(2),
  birth_date: z.string().optional(),
  sex: z.string().optional(),
  tumor_type: z.string().min(1),
  treatment_line: z.string().optional(),
  ecog: z.number().int().min(0).max(5).default(0),
  is_active: z.boolean().optional(),
  demographics: z.record(z.any()).default({})
});

router.get("/patients", validate({ query: paginationQuery }), index);
router.post("/patients", validate({ body: patientSchema }), create);
router.get("/patients/:id", validate({ params: uuidParam }), show);
router.put("/patients/:id", validate({ params: uuidParam, body: patientSchema.partial() }), update);
router.get("/patients/:id/state", validate({ params: uuidParam }), state);
router.get("/patients/:id/summary", validate({ params: uuidParam }), summary);

export default router;
