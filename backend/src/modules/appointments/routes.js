import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { create, index } from "./controller.js";

const router = Router();

const appointmentSchema = z.object({
  patient_id: z.string().uuid(),
  professional: z.string().trim().min(2).max(150),
  specialty: z.string().trim().min(2).max(120),
  scheduled_at: z.string().datetime(),
  status: z.enum(["agendada", "realizada", "cancelada"]).optional(),
  notes: z.string().max(1000).optional()
});

router.get("/appointments", index);
router.post("/appointments", validate({ body: appointmentSchema }), create);

export default router;
