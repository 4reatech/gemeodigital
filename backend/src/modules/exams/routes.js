import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { examIdParam, uuidParam } from "../../utils/validators.js";
import { all, create, index, show } from "./controller.js";

const router = Router();

const examSchema = z.object({
  exam_type_code: z.string().min(1).optional(),
  exam_type_id: z.string().uuid().optional(),
  collected_at: z.string().optional(),
  values: z.record(z.any()),
  clinical_review: z.record(z.any()).optional()
}).refine((value) => value.exam_type_code || value.exam_type_id, "exam_type_code or exam_type_id is required");

const examQuery = z.object({
  type: z.string().optional(),
  from: z.string().optional(),
  to: z.string().optional()
});

router.post("/patients/:id/exams", validate({ params: uuidParam, body: examSchema }), create);
router.get("/patients/:id/exams", validate({ params: uuidParam, query: examQuery }), index);
router.get("/exams", all);
router.get("/exams/:examId", validate({ params: examIdParam }), show);

export default router;
