import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { classifyMedicalExam } from "./controller.js";

const router = Router();

const classifySchema = z.object({
  file_name: z.string().min(1),
  mime_type: z.string().optional(),
  extensao: z.string().optional(),
  extracted_text: z.string().optional(),
  dicom: z.boolean().optional(),
  fonte_texto: z.string().optional(),
  sinais_validacao: z.array(z.string()).optional(),
  biomarcadores: z.array(z.record(z.any())).optional(),
  structured_data: z.record(z.any()).optional(),
});

router.post("/documents/classify-medical-exam", validate({ body: classifySchema }), classifyMedicalExam);

export default router;
