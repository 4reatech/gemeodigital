import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import { alertIdParam, uuidParam } from "../../utils/validators.js";
import { allAlerts, patientAlerts, read, resolve } from "./controller.js";

const router = Router();
const alertQuery = z.object({ level: z.coerce.number().int().min(1).max(3).optional() });
const resolveSchema = z.object({ resolution_notes: z.string().min(1) });

router.get("/patients/:id/alerts", validate({ params: uuidParam, query: alertQuery }), patientAlerts);
router.get("/alerts", validate({ query: alertQuery }), allAlerts);
router.patch("/alerts/:alertId/read", validate({ params: alertIdParam }), read);
router.patch("/alerts/:alertId/resolve", validate({ params: alertIdParam, body: resolveSchema }), resolve);

export default router;
