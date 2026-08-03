import {
  archiveCustomTreatmentForPatient,
  createCustomTreatmentForPatient,
  getAvailableTreatments,
  getDigitalTwin,
  getLatestSimulation,
  listSimulations,
  reproduceSimulation,
  runSimulationForPatient
} from "./service.js";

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

export async function createCustomTreatment(req, res, next) {
  try {
    const created = await createCustomTreatmentForPatient(req.user.id, req.params.id, req.body);
    const library = await getAvailableTreatments(req.user.id, req.params.id);
    const treatment = library.treatments.find((item) => item.id === created.code);
    res.status(201).json({ data: treatment || created });
  } catch (error) {
    next(error);
  }
}

export async function archiveCustomTreatment(req, res, next) {
  try {
    res.json({ data: await archiveCustomTreatmentForPatient(req.user.id, req.params.id, req.params.protocolId) });
  } catch (error) {
    next(error);
  }
}

export async function reproduce(req, res, next) {
  try {
    res.json({ data: await reproduceSimulation(req.user.id, req.params.id, req.params.simulationId) });
  } catch (error) {
    next(error);
  }
}
