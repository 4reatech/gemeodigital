import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { uuidParam } from "../../utils/validators.js";
import { archiveCustomTreatment, createCustomTreatment, digitalTwin, history, latest, reproduce, run, treatments } from "./controller.js";

const router = Router();
const runSchema = z.object({
  n: z.number().int().positive().max(5000).optional(),
  horizonDays: z.number().int().positive().max(365).optional(),
  stepHours: z.number().int().positive().max(24).optional(),
  treatment_codes: z.array(z.string().min(1)).max(12).optional(),
  treatmentCodes: z.array(z.string().min(1)).max(12).optional()
}).default({});

const customTreatmentSchema = z.object({
  name: z.string().trim().min(3).max(180),
  scope: z.enum(["patient", "professional"]).default("patient"),
  cancerGroup: z.enum(["pulmao", "mama", "melanoma", "renal", "colorretal", "gastrico", "pancreas", "prostata", "outro", "todos"]),
  category: z.enum(["immunotherapy", "chemotherapy", "targeted", "hormone", "support", "procedure"]),
  indication: z.string().trim().min(3).max(2000),
  mechanism: z.string().trim().min(2).max(1000),
  lineOfTherapy: z.string().trim().max(80).optional(),
  treatmentIntent: z.string().trim().max(80).optional(),
  agentNames: z.array(z.string().trim().min(1).max(160)).max(20).default([]),
  doseSchedule: z.record(z.any()).default({}),
  biomarkerLabels: z.array(z.string().trim().min(1).max(160)).max(30).default([]),
  monitoring: z.array(z.string().trim().min(1).max(160)).max(30).default([]),
  organsRisk: z.array(z.string().trim().min(1).max(120)).max(20).default([]),
  baseTreatmentCode: z.string().trim().max(120).optional(),
  evidenceTitle: z.string().trim().max(240).optional(),
  evidenceUrl: z.union([z.string().trim().url(), z.literal("")]).optional(),
  evidenceLevel: z.enum(["LEVEL_A", "LEVEL_B", "LEVEL_C", "LEVEL_D"]).default("LEVEL_D"),
  regulatoryStatus: z.enum(["anvisa_verified", "institutional", "not_verified"]).default("not_verified"),
  offLabel: z.boolean().default(false),
  experimental: z.boolean().default(false),
  notes: z.string().trim().max(4000).optional(),
  acknowledged: z.literal(true)
});

const customTreatmentParams = z.object({
  id: z.string().uuid(),
  protocolId: z.string().uuid()
});

router.get("/patients/:id/simulation/digital-twin", validate({ params: uuidParam }), digitalTwin);
router.get("/patients/:id/simulation/treatments", validate({ params: uuidParam }), treatments);
router.post("/patients/:id/simulation/custom-treatments", validate({ params: uuidParam, body: customTreatmentSchema }), createCustomTreatment);
router.delete("/patients/:id/simulation/custom-treatments/:protocolId", validate({ params: customTreatmentParams }), archiveCustomTreatment);
router.get("/patients/:id/simulation/latest", validate({ params: uuidParam }), latest);
router.post("/patients/:id/simulation/run", validate({ params: uuidParam, body: runSchema }), run);
router.post("/patients/:id/simulation/:simulationId/reproduce", validate({ params: z.object({ id: z.string().uuid(), simulationId: z.string().uuid() }) }), reproduce);
router.get("/patients/:id/simulation/history", validate({ params: uuidParam }), history);

export default router;
