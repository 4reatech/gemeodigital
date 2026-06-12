import { createTimelineEvent, listPatientTimeline } from "./service.js";

export async function index(req, res, next) {
  try {
    const result = await listPatientTimeline(req.user.id, req.params.patientId, req.query);
    res.json({
      data: result.rows,
      pagination: {
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: Math.ceil(result.total / result.limit) || 1
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function create(req, res, next) {
  try {
    res.status(201).json({ data: await createTimelineEvent(req.user.id, req.params.patientId, req.body) });
  } catch (error) {
    next(error);
  }
}
