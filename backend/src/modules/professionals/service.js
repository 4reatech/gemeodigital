import db from "../../config/db.js";
import { ApiError } from "../../middleware/errorHandler.js";

async function ownedPatient(doctorId, patientId, trx = db) {
  const patient = await trx("patients").where({ id: patientId, doctor_id: doctorId }).first();
  if (!patient) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente não encontrado");
  return patient;
}

async function audit(trx, patientId, actorUserId, eventType, details = {}) {
  await trx("care_team_audit_events").insert({
    patient_id: patientId,
    actor_user_id: actorUserId,
    event_type: eventType,
    details: JSON.stringify(details)
  });
}

async function ensureOwnerProfessional(doctorId, trx = db) {
  const user = await trx("users").where({ id: doctorId }).first();
  let professional = await trx("clinical_professionals").where({ owner_doctor_id: doctorId, user_id: doctorId }).first();
  if (professional) return professional;
  professional = await trx("clinical_professionals").where({ owner_doctor_id: doctorId, email: user.email }).first();
  if (professional) {
    [professional] = await trx("clinical_professionals").where({ id: professional.id }).update({
      user_id: doctorId,
      name: user.name,
      crm: user.crm || professional.crm,
      specialty: user.specialty || professional.specialty,
      institution: user.institution || professional.institution,
      status: "ativo",
      updated_at: trx.fn.now()
    }).returning("*");
    return professional;
  }
  [professional] = await trx("clinical_professionals").insert({
    owner_doctor_id: doctorId,
    user_id: doctorId,
    name: user.name,
    email: user.email,
    crm: user.crm || null,
    specialty: user.specialty || "Oncologia",
    institution: user.institution || "Conta principal",
    professional_type: user.role === "nurse" ? "enfermagem" : "medico",
    status: "ativo"
  }).returning("*");
  return professional;
}

async function ensureOwnerMemberships(doctorId) {
  return db.transaction(async (trx) => {
    const owner = await ensureOwnerProfessional(doctorId, trx);
    const patients = await trx("patients").where({ doctor_id: doctorId, is_active: true }).select("id");
    for (const patient of patients) {
      const existing = await trx("patient_team_members")
        .where({ patient_id: patient.id, professional_id: owner.id })
        .whereNull("ended_at")
        .first();
      if (!existing) {
        const [member] = await trx("patient_team_members").insert({
          patient_id: patient.id,
          professional_id: owner.id,
          care_role: "proprietario",
          is_primary: true,
          receives_alerts: true,
          access_level: "completo",
          created_by: doctorId
        }).returning("*");
        await trx("patient_care_coordination").insert({
          patient_id: patient.id,
          coordinator_member_id: member.id,
          priority: "rotina",
          updated_by: doctorId
        }).onConflict("patient_id").ignore();
      }
    }
    return owner;
  });
}

function memberSelect(query) {
  return query
    .join("clinical_professionals as cp", "cp.id", "ptm.professional_id")
    .select(
      "ptm.*",
      "cp.name as professional_name",
      "cp.email as professional_email",
      "cp.crm as professional_crm",
      "cp.specialty as professional_specialty",
      "cp.institution as professional_institution",
      "cp.professional_type",
      "cp.status as professional_status",
      "cp.availability as professional_availability"
    );
}

export async function listProfessionals(doctorId) {
  await ensureOwnerProfessional(doctorId);
  return db("clinical_professionals as cp")
    .where({ "cp.owner_doctor_id": doctorId })
    .leftJoin("patient_team_members as ptm", function joinMembers() {
      this.on("ptm.professional_id", "cp.id").andOnNull("ptm.ended_at");
    })
    .groupBy("cp.id")
    .select("cp.*")
    .countDistinct("ptm.patient_id as active_patient_count")
    .orderBy("cp.name");
}

export async function createProfessional(doctorId, input) {
  await ensureOwnerProfessional(doctorId);
  const existing = await db("clinical_professionals").where({ owner_doctor_id: doctorId, email: input.email }).first();
  if (existing) throw new ApiError(409, "PROFESSIONAL_EXISTS", "Já existe um profissional com este e-mail");
  const [professional] = await db("clinical_professionals").insert({
    ...input,
    owner_doctor_id: doctorId,
    crm: input.crm || null,
    institution: input.institution || null,
    phone: input.phone || null,
    availability: input.availability || null,
    status: input.status || "convidado"
  }).returning("*");
  return professional;
}

export async function updateProfessional(doctorId, professionalId, input) {
  const professional = await db("clinical_professionals").where({ id: professionalId, owner_doctor_id: doctorId }).first();
  if (!professional) throw new ApiError(404, "PROFESSIONAL_NOT_FOUND", "Profissional não encontrado");
  const [updated] = await db("clinical_professionals").where({ id: professionalId }).update({ ...input, updated_at: db.fn.now() }).returning("*");
  return updated;
}

export async function getCareTeams(doctorId) {
  await ensureOwnerMemberships(doctorId);
  const patients = await db("patients").where({ doctor_id: doctorId, is_active: true }).orderBy("name");
  const patientIds = patients.map((patient) => patient.id);
  if (!patientIds.length) return [];

  const [members, coordinations, handoffs, tasks, auditEvents] = await Promise.all([
    memberSelect(db("patient_team_members as ptm").whereIn("ptm.patient_id", patientIds).whereNull("ptm.ended_at")).orderBy("ptm.is_primary", "desc").orderBy("cp.name"),
    db("patient_care_coordination").whereIn("patient_id", patientIds),
    db("patient_care_handoffs as handoff")
      .join("users as creator", "creator.id", "handoff.created_by")
      .whereIn("handoff.patient_id", patientIds)
      .select("handoff.*", "creator.name as created_by_name")
      .orderBy("handoff.created_at", "desc"),
    db("care_team_tasks").whereIn("patient_id", patientIds).whereNot({ status: "cancelada" }).orderBy("due_at", "asc"),
    db("care_team_audit_events").whereIn("patient_id", patientIds).orderBy("created_at", "desc")
  ]);

  return patients.map((patient) => ({
    patient,
    members: members.filter((member) => member.patient_id === patient.id),
    coordination: coordinations.find((item) => item.patient_id === patient.id) || null,
    handoffs: handoffs.filter((handoff) => handoff.patient_id === patient.id),
    tasks: tasks.filter((task) => task.patient_id === patient.id),
    recent_audit: auditEvents.filter((event) => event.patient_id === patient.id).slice(0, 5)
  }));
}

export async function listAuditEvents(doctorId, patientId) {
  await ownedPatient(doctorId, patientId);
  return db("care_team_audit_events as event")
    .join("users as actor", "actor.id", "event.actor_user_id")
    .where({ "event.patient_id": patientId })
    .select("event.*", "actor.name as actor_name")
    .orderBy("event.created_at", "desc")
    .limit(100);
}

export async function addTeamMember(doctorId, patientId, input) {
  await ownedPatient(doctorId, patientId);
  const professional = await db("clinical_professionals").where({ id: input.professional_id, owner_doctor_id: doctorId }).first();
  if (!professional) throw new ApiError(404, "PROFESSIONAL_NOT_FOUND", "Profissional não encontrado");
  const active = await db("patient_team_members").where({ patient_id: patientId, professional_id: professional.id }).whereNull("ended_at").first();
  if (active) throw new ApiError(409, "MEMBER_ALREADY_LINKED", "Profissional já faz parte desta equipe");

  return db.transaction(async (trx) => {
    const [member] = await trx("patient_team_members").insert({
      ...input,
      patient_id: patientId,
      created_by: doctorId,
      notes: input.notes || null
    }).returning("*");
    await audit(trx, patientId, doctorId, "member_linked", { member_id: member.id, professional_id: professional.id, professional_name: professional.name, care_role: input.care_role });
    return member;
  });
}

export async function updateTeamMember(doctorId, patientId, memberId, input) {
  await ownedPatient(doctorId, patientId);
  const member = await db("patient_team_members").where({ id: memberId, patient_id: patientId }).whereNull("ended_at").first();
  if (!member) throw new ApiError(404, "TEAM_MEMBER_NOT_FOUND", "Vínculo profissional não encontrado");
  if (member.care_role === "proprietario" && (input.care_role || input.access_level || input.is_primary === false)) {
    throw new ApiError(409, "OWNER_MEMBER_PROTECTED", "O profissional proprietario exige transferencia formal do prontuario");
  }
  return db.transaction(async (trx) => {
    const [updated] = await trx("patient_team_members").where({ id: memberId }).update({ ...input, updated_at: db.fn.now() }).returning("*");
    await audit(trx, patientId, doctorId, "member_updated", { member_id: memberId, changes: input });
    return updated;
  });
}

export async function unlinkTeamMember(doctorId, patientId, memberId, { reason, replacement_member_id: replacementMemberId }) {
  await ownedPatient(doctorId, patientId);
  const member = await db("patient_team_members").where({ id: memberId, patient_id: patientId }).whereNull("ended_at").first();
  if (!member) throw new ApiError(404, "TEAM_MEMBER_NOT_FOUND", "Vínculo profissional não encontrado");
  if (member.care_role === "proprietario") throw new ApiError(409, "OWNER_MEMBER_PROTECTED", "Transfira formalmente o prontuario antes de remover o proprietario");

  const [coordination, openTasks] = await Promise.all([
    db("patient_care_coordination").where({ patient_id: patientId, coordinator_member_id: memberId }).first(),
    db("care_team_tasks").where({ patient_id: patientId, assigned_member_id: memberId, status: "aberta" })
  ]);
  let replacement = null;
  if (replacementMemberId) replacement = await db("patient_team_members").where({ id: replacementMemberId, patient_id: patientId }).whereNull("ended_at").first();
  if ((coordination || openTasks.length) && !replacement) {
    throw new ApiError(409, "REPLACEMENT_REQUIRED", "Escolha um substituto para assumir a coordenação ou as pendências abertas");
  }

  return db.transaction(async (trx) => {
    if (coordination) await trx("patient_care_coordination").where({ patient_id: patientId }).update({ coordinator_member_id: replacement.id, updated_by: doctorId, updated_at: trx.fn.now() });
    if (openTasks.length) await trx("care_team_tasks").where({ patient_id: patientId, assigned_member_id: memberId, status: "aberta" }).update({ assigned_member_id: replacement.id, updated_at: trx.fn.now() });
    const [ended] = await trx("patient_team_members").where({ id: memberId }).update({ ended_at: trx.fn.now(), end_reason: reason, is_primary: false, receives_alerts: false, updated_at: trx.fn.now() }).returning("*");
    await audit(trx, patientId, doctorId, "member_unlinked", { member_id: memberId, reason, replacement_member_id: replacement?.id || null, reassigned_tasks: openTasks.length, reassigned_coordination: Boolean(coordination) });
    return ended;
  });
}

export async function updateCareCoordination(doctorId, patientId, input) {
  await ownedPatient(doctorId, patientId);
  if (input.coordinator_member_id) {
    const member = await db("patient_team_members").where({ id: input.coordinator_member_id, patient_id: patientId }).whereNull("ended_at").first();
    if (!member) throw new ApiError(400, "INVALID_COORDINATOR", "Coordenador precisa fazer parte da equipe ativa");
  }
  return db.transaction(async (trx) => {
    const payload = { ...input, updated_by: doctorId, updated_at: trx.fn.now() };
    const [coordination] = await trx("patient_care_coordination").insert({ patient_id: patientId, ...payload }).onConflict("patient_id").merge(payload).returning("*");
    await audit(trx, patientId, doctorId, "coordination_updated", { changes: input });
    return coordination;
  });
}

export async function createCareHandoff(doctorId, patientId, input) {
  await ownedPatient(doctorId, patientId);
  return db.transaction(async (trx) => {
    const [handoff] = await trx("patient_care_handoffs")
      .insert({
        patient_id: patientId,
        created_by: doctorId,
        note: input.note.trim()
      })
      .returning("*");
    await audit(trx, patientId, doctorId, "handoff_created", { handoff_id: handoff.id });
    const creator = await trx("users").where({ id: doctorId }).select("name").first();
    return { ...handoff, created_by_name: creator?.name || null };
  });
}

export async function createCareTask(doctorId, patientId, input) {
  await ownedPatient(doctorId, patientId);
  if (input.assigned_member_id) {
    const member = await db("patient_team_members").where({ id: input.assigned_member_id, patient_id: patientId }).whereNull("ended_at").first();
    if (!member) throw new ApiError(400, "INVALID_ASSIGNEE", "Responsavel precisa fazer parte da equipe ativa");
  }
  return db.transaction(async (trx) => {
    const [task] = await trx("care_team_tasks").insert({ ...input, patient_id: patientId, created_by: doctorId }).returning("*");
    await audit(trx, patientId, doctorId, "task_created", { task_id: task.id, title: task.title, assigned_member_id: task.assigned_member_id });
    return task;
  });
}

export async function updateCareTask(doctorId, patientId, taskId, input) {
  await ownedPatient(doctorId, patientId);
  const task = await db("care_team_tasks").where({ id: taskId, patient_id: patientId }).first();
  if (!task) throw new ApiError(404, "CARE_TASK_NOT_FOUND", "Pendência não encontrada");
  if (input.assigned_member_id) {
    const member = await db("patient_team_members").where({ id: input.assigned_member_id, patient_id: patientId }).whereNull("ended_at").first();
    if (!member) throw new ApiError(400, "INVALID_ASSIGNEE", "Responsavel precisa fazer parte da equipe ativa");
  }
  return db.transaction(async (trx) => {
    const completion = input.status === "concluida" ? { completed_by: doctorId, completed_at: trx.fn.now() } : input.status === "aberta" ? { completed_by: null, completed_at: null } : {};
    const [updated] = await trx("care_team_tasks").where({ id: taskId }).update({ ...input, ...completion, updated_at: trx.fn.now() }).returning("*");
    await audit(trx, patientId, doctorId, "task_updated", { task_id: taskId, changes: input });
    return updated;
  });
}

export async function deleteCareTask(doctorId, patientId, taskId) {
  await ownedPatient(doctorId, patientId);
  const task = await db("care_team_tasks").where({ id: taskId, patient_id: patientId }).first();
  if (!task) throw new ApiError(404, "CARE_TASK_NOT_FOUND", "Pendência não encontrada");
  return db.transaction(async (trx) => {
    const [cancelled] = await trx("care_team_tasks").where({ id: taskId }).update({ status: "cancelada", updated_at: trx.fn.now() }).returning("*");
    await audit(trx, patientId, doctorId, "task_cancelled", { task_id: taskId, title: task.title });
    return cancelled;
  });
}
