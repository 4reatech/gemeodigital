import {
  addTeamMember,
  createCareHandoff,
  createCareTask,
  createProfessional,
  deleteCareTask,
  getCareTeams,
  listAuditEvents,
  listProfessionals,
  unlinkTeamMember,
  updateCareCoordination,
  updateCareTask,
  updateProfessional,
  updateTeamMember
} from "./service.js";

export async function directory(req, res, next) {
  try { res.json({ data: await listProfessionals(req.user.id) }); } catch (error) { next(error); }
}

export async function create(req, res, next) {
  try { res.status(201).json({ data: await createProfessional(req.user.id, req.body) }); } catch (error) { next(error); }
}

export async function update(req, res, next) {
  try { res.json({ data: await updateProfessional(req.user.id, req.params.professionalId, req.body) }); } catch (error) { next(error); }
}

export async function teams(req, res, next) {
  try { res.json({ data: await getCareTeams(req.user.id) }); } catch (error) { next(error); }
}

export async function audit(req, res, next) {
  try { res.json({ data: await listAuditEvents(req.user.id, req.params.id) }); } catch (error) { next(error); }
}

export async function addMember(req, res, next) {
  try { res.status(201).json({ data: await addTeamMember(req.user.id, req.params.id, req.body) }); } catch (error) { next(error); }
}

export async function updateMember(req, res, next) {
  try { res.json({ data: await updateTeamMember(req.user.id, req.params.id, req.params.memberId, req.body) }); } catch (error) { next(error); }
}

export async function removeMember(req, res, next) {
  try { res.json({ data: await unlinkTeamMember(req.user.id, req.params.id, req.params.memberId, req.body) }); } catch (error) { next(error); }
}

export async function updateCoordination(req, res, next) {
  try { res.json({ data: await updateCareCoordination(req.user.id, req.params.id, req.body) }); } catch (error) { next(error); }
}

export async function createHandoff(req, res, next) {
  try { res.status(201).json({ data: await createCareHandoff(req.user.id, req.params.id, req.body) }); } catch (error) { next(error); }
}

export async function createTask(req, res, next) {
  try { res.status(201).json({ data: await createCareTask(req.user.id, req.params.id, req.body) }); } catch (error) { next(error); }
}

export async function updateTask(req, res, next) {
  try { res.json({ data: await updateCareTask(req.user.id, req.params.id, req.params.taskId, req.body) }); } catch (error) { next(error); }
}

export async function removeTask(req, res, next) {
  try { res.json({ data: await deleteCareTask(req.user.id, req.params.id, req.params.taskId) }); } catch (error) { next(error); }
}
