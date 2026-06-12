import { createAppointment, listAppointments } from "./service.js";

export async function index(req, res, next) {
  try {
    res.json({ data: await listAppointments(req.user.id) });
  } catch (error) {
    next(error);
  }
}

export async function create(req, res, next) {
  try {
    res.status(201).json({ data: await createAppointment(req.user.id, req.body) });
  } catch (error) {
    next(error);
  }
}
