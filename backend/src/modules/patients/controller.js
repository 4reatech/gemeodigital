import { paginatedResponse, paginate } from "../../utils/validators.js";
import {
  createPatient,
  createPatientDocument,
  deletePatientDocument,
  getPatient,
  getPatientState,
  getPatientSummary,
  listPatientSymptoms,
  listPatientDocuments,
  listPatients,
  createPatientSymptom,
  updatePatient
} from "./service.js";

export async function index(req, res, next) {
  try {
    const pageInfo = paginate(req.query);
    const { rows, total } = await listPatients(req.user.id, pageInfo);
    res.json(paginatedResponse(rows, total, pageInfo.page, pageInfo.limit));
  } catch (error) {
    next(error);
  }
}

export async function create(req, res, next) {
  try {
    res.status(201).json({ data: await createPatient(req.user.id, req.body) });
  } catch (error) {
    next(error);
  }
}

export async function show(req, res, next) {
  try {
    res.json({ data: await getPatient(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}

export async function update(req, res, next) {
  try {
    res.json({ data: await updatePatient(req.user.id, req.params.id, req.body) });
  } catch (error) {
    next(error);
  }
}

export async function state(req, res, next) {
  try {
    res.json({ data: await getPatientState(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}

export async function summary(req, res, next) {
  try {
    res.json({ data: await getPatientSummary(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}

export async function documents(req, res, next) {
  try {
    res.json({ data: await listPatientDocuments(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}

export async function createDocument(req, res, next) {
  try {
    res.status(201).json({ data: await createPatientDocument(req.user.id, req.params.id, req.body) });
  } catch (error) {
    next(error);
  }
}

export async function deleteDocument(req, res, next) {
  try {
    res.json({ data: await deletePatientDocument(req.user.id, req.params.id, req.params.documentId) });
  } catch (error) {
    next(error);
  }
}

export async function symptoms(req, res, next) {
  try {
    res.json({ data: await listPatientSymptoms(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}

export async function createSymptom(req, res, next) {
  try {
    res.status(201).json({ data: await createPatientSymptom(req.user.id, req.params.id, req.body) });
  } catch (error) {
    next(error);
  }
}
