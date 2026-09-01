import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { create, index, review } from "./controller.js";

const router = Router();

const reportSchema = z.object({
  patient_id: z.string().uuid().nullable().optional(),
  simulation_id: z.string().uuid().nullable().optional(),
  title: z.string().trim().min(3).max(240),
  period: z.string().trim().max(120).optional(),
  status: z.enum(["rascunho", "finalizado"]),
  origin: z.enum(["manual", "simulacao"]),
  model_version: z.string().trim().max(120).nullable().optional(),
  result_checksum: z.string().trim().max(128).nullable().optional(),
  document_checksum: z.string().trim().max(128).nullable().optional(),
  audit_snapshot: z.record(z.any()).optional(),
  generated_at: z.string().datetime().optional()
});

const reviewSchema = z.object({
  decision: z.enum(["revisado", "rejeitado"]),
  checklist: z.record(z.boolean()),
  comments: z.string().trim().max(4000).optional()
});

router.get("/reports", index);
router.post("/reports", validate({ body: reportSchema }), create);
router.patch("/reports/:reportId/review", validate({ params: z.object({ reportId: z.string().uuid() }), body: reviewSchema }), review);

export default router;
