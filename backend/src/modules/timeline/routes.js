import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { create, index } from "./controller.js";

const router = Router();

const timelineParam = z.object({
  patientId: z.string().uuid()
});

const eventTypes = [
  "EXAM",
  "EXAM_UPLOAD",
  "SYMPTOM",
  "ALERT",
  "APPOINTMENT",
  "MEDICAL_CONDUCT",
  "RISK_UPDATE",
  "NOTE"
];

const severities = ["NONE", "LOW", "MODERATE", "HIGH", "CRITICAL"];

const timelineQuery = z.object({
  eventType: z.enum(eventTypes).optional(),
  severity: z.enum(severities).optional(),
  dateFrom: z.string().datetime().optional(),
  dateTo: z.string().datetime().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(50)
});

const timelineEventSchema = z.object({
  event_type: z.enum(["MEDICAL_CONDUCT", "NOTE"]),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().min(3).max(3000),
  event_date: z.string().datetime(),
  severity: z.enum(severities).default("NONE"),
  metadata_json: z.record(z.any()).optional()
});

router.get("/patients/:patientId/timeline", validate({ params: timelineParam, query: timelineQuery }), index);
router.post("/patients/:patientId/timeline", validate({ params: timelineParam, body: timelineEventSchema }), create);

export default router;
