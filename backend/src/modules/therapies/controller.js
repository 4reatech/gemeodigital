import { addPatientTherapy, addTherapyCycle, currentBlissAndStc, listPatientTherapies, listTherapyTypes, listWeights } from "./service.js";

export async function types(_req, res, next) {
  try {
    res.json({ data: await listTherapyTypes() });
  } catch (error) {
    next(error);
  }
}

export async function index(req, res, next) {
  try {
    res.json({ data: await listPatientTherapies(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}

export async function create(req, res, next) {
  try {
    res.status(201).json({ data: await addPatientTherapy(req.user.id, req.params.id, req.body) });
  } catch (error) {
    next(error);
  }
}

export async function cycle(req, res, next) {
  try {
    res.status(201).json({ data: await addTherapyCycle(req.user.id, req.params.id, req.params.tid, req.body) });
  } catch (error) {
    next(error);
  }
}

export async function weights(req, res, next) {
  try {
    res.json({ data: await listWeights(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}

export async function bliss(req, res, next) {
  try {
    res.json({ data: await currentBlissAndStc(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}
