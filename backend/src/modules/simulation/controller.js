import { getAvailableTreatments, getDigitalTwin, getLatestSimulation, listSimulations, runSimulationForPatient } from "./service.js";

export async function latest(req, res, next) {
  try {
    res.json({ data: (await getLatestSimulation(req.user.id, req.params.id)) || null });
  } catch (error) {
    next(error);
  }
}

export async function run(req, res, next) {
  try {
    res.status(202).json({ data: await runSimulationForPatient(req.user.id, req.params.id, req.body || {}) });
  } catch (error) {
    next(error);
  }
}

export async function digitalTwin(req, res, next) {
  try {
    res.json({ data: await getDigitalTwin(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}

export async function treatments(req, res, next) {
  try {
    res.json({ data: await getAvailableTreatments(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}

export async function history(req, res, next) {
  try {
    res.json({ data: await listSimulations(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}
