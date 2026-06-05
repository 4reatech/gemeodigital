import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { paginationQuery, uuidParam } from "../../utils/validators.js";
import {
  create,
  createDocument,
  createSymptom,
  deleteDocument,
  documents,
  index,
  show,
  state,
  summary,
  symptoms,
  update
} from "./controller.js";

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

const documentSchema = z.object({
  file_name: z.string().min(1),
  document_type: z.enum(["imagem", "laboratorio", "laudo", "outro"]).default("outro"),
  mime_type: z.string().min(1),
  size_bytes: z.number().int().nonnegative().default(0),
  content_base64: z.string().min(1),
  notes: z.string().optional(),
  processing_status: z.enum(["pending", "processing", "processed", "error"]).optional(),
  extracted_text: z.string().optional(),
  structured_data: z.record(z.any()).optional(),
  extracted_biomarkers: z.array(z.record(z.any())).optional(),
  critical_findings: z.array(z.record(z.any())).optional(),
  clinical_summary: z.string().optional(),
  ocr_version: z.string().optional()
});

const documentParam = uuidParam.extend({
  documentId: z.string().uuid()
});

const symptomSchema = z.object({
  symptom_name: z.string().min(2).max(80),
  intensity: z.number().int().min(1).max(5),
  observation: z.string().max(500).optional(),
  recorded_at: z.string().datetime().optional(),
  source: z.string().max(60).optional()
});

router.get("/patients", validate({ query: paginationQuery }), index);
router.post("/patients", validate({ body: patientSchema }), create);
router.get("/patients/:id", validate({ params: uuidParam }), show);
router.put("/patients/:id", validate({ params: uuidParam, body: patientSchema.partial() }), update);
router.get("/patients/:id/state", validate({ params: uuidParam }), state);
router.get("/patients/:id/summary", validate({ params: uuidParam }), summary);
router.get("/patients/:id/documents", validate({ params: uuidParam }), documents);
router.post("/patients/:id/documents", validate({ params: uuidParam, body: documentSchema }), createDocument);
router.delete("/patients/:id/documents/:documentId", validate({ params: documentParam }), deleteDocument);
router.get("/patients/:id/symptoms", validate({ params: uuidParam }), symptoms);
router.post("/patients/:id/symptoms", validate({ params: uuidParam, body: symptomSchema }), createSymptom);

export default router;
