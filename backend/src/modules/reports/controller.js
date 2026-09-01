import { listReports, reviewReport, upsertReport } from "./service.js";

export async function index(req, res, next) {
  try {
    res.json({ data: await listReports(req.user.id) });
  } catch (error) {
    next(error);
  }
}

export async function create(req, res, next) {
  try {
    res.status(201).json({ data: await upsertReport(req.user.id, req.body) });
  } catch (error) {
    next(error);
  }
}

export async function review(req, res, next) {
  try {
    res.json({ data: await reviewReport(req.user.id, req.params.reportId, req.body) });
  } catch (error) {
    next(error);
  }
}
