import { createExam, getExam, listAllExams, listPatientExams } from "./service.js";

export async function create(req, res, next) {
  try {
    res.status(201).json({ data: await createExam(req.user.id, req.params.id, req.body) });
  } catch (error) {
    next(error);
  }
}

export async function index(req, res, next) {
  try {
    res.json({ data: await listPatientExams(req.user.id, req.params.id, req.query) });
  } catch (error) {
    next(error);
  }
}

export async function all(req, res, next) {
  try {
    res.json({ data: await listAllExams(req.user.id) });
  } catch (error) {
    next(error);
  }
}

export async function show(req, res, next) {
  try {
    res.json({ data: await getExam(req.user.id, req.params.examId) });
  } catch (error) {
    next(error);
  }
}
