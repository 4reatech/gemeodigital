import { paginatedResponse, paginate } from "../../utils/validators.js";
import {
  biomarkerHistory,
  latestBiomarkers,
  ldhSeries,
  nlrSeries,
  patientLearningEvents,
  patientLearningProfile,
  siriSeries
} from "./service.js";

export async function latest(req, res, next) {
  try {
    res.json({ data: (await latestBiomarkers(req.user.id, req.params.id)) || null });
  } catch (error) {
    next(error);
  }
}

export async function history(req, res, next) {
  try {
    const pageInfo = paginate(req.query);
    const { rows, total } = await biomarkerHistory(req.user.id, req.params.id, pageInfo);
    res.json(paginatedResponse(rows, total, pageInfo.page, pageInfo.limit));
  } catch (error) {
    next(error);
  }
}

export async function nlr(req, res, next) {
  try {
    res.json({ data: await nlrSeries(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}

export async function ldh(req, res, next) {
  try {
    res.json({ data: await ldhSeries(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}

export async function siri(req, res, next) {
  try {
    res.json({ data: await siriSeries(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}

export async function learning(req, res, next) {
  try {
    res.json({ data: await patientLearningProfile(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}

export async function learningHistory(req, res, next) {
  try {
    res.json({ data: await patientLearningEvents(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}
