import { listAllAlerts, listPatientAlerts, markRead, resolveAlert } from "./service.js";

export async function patientAlerts(req, res, next) {
  try {
    res.json({ data: await listPatientAlerts(req.user.id, req.params.id, req.query) });
  } catch (error) {
    next(error);
  }
}

export async function allAlerts(req, res, next) {
  try {
    res.json({ data: await listAllAlerts(req.user.id, req.query) });
  } catch (error) {
    next(error);
  }
}

export async function read(req, res, next) {
  try {
    res.json({ data: await markRead(req.user.id, req.params.alertId) });
  } catch (error) {
    next(error);
  }
}

export async function resolve(req, res, next) {
  try {
    res.json({ data: await resolveAlert(req.user.id, req.params.alertId, req.body.resolution_notes) });
  } catch (error) {
    next(error);
  }
}
