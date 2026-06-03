import { Router } from "express";
import { validate } from "../../middleware/validate.js";
import { paginationQuery, uuidParam } from "../../utils/validators.js";
import { history, latest, ldh, learning, learningHistory, nlr, siri } from "./controller.js";

const router = Router();

router.get("/patients/:id/biomarkers/latest", validate({ params: uuidParam }), latest);
router.get("/patients/:id/biomarkers/history", validate({ params: uuidParam, query: paginationQuery }), history);
router.get("/patients/:id/biomarkers/nlr", validate({ params: uuidParam }), nlr);
router.get("/patients/:id/biomarkers/ldh", validate({ params: uuidParam }), ldh);
router.get("/patients/:id/biomarkers/siri", validate({ params: uuidParam }), siri);
router.get("/patients/:id/learning-profile", validate({ params: uuidParam }), learning);
router.get("/patients/:id/learning-events", validate({ params: uuidParam }), learningHistory);

export default router;
