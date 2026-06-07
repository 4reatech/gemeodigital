import { Router } from "express";
import { z } from "zod";
import { validate } from "../../middleware/validate.js";
import {
  addMember,
  audit,
  create,
  createHandoff,
  createTask,
  directory,
  removeMember,
  removeTask,
  teams,
  update,
  updateCoordination,
  updateMember,
  updateTask
} from "./controller.js";

const router = Router();
const uuid = z.string().uuid();
const patientParam = z.object({ id: uuid });
const professionalParam = z.object({ professionalId: uuid });
const memberParam = z.object({ id: uuid, memberId: uuid });
const taskParam = z.object({ id: uuid, taskId: uuid });

const professionalSchema = z.object({
  name: z.string().min(2).max(150),
  email: z.string().email(),
  crm: z.string().max(40).optional(),
  specialty: z.string().min(2).max(120),
  institution: z.string().max(160).optional(),
  professional_type: z.enum(["medico", "enfermagem", "farmacia", "psicologia", "nutricao", "fisioterapia", "outro"]).default("medico"),
  phone: z.string().max(40).optional(),
  availability: z.string().max(160).optional(),
  status: z.enum(["ativo", "convidado", "inativo"]).optional()
});

const memberSchema = z.object({
  professional_id: uuid,
  care_role: z.enum(["proprietario", "oncologista_responsavel", "medico_assistente", "radiologista", "patologista", "enfermagem_referencia", "farmaceutico", "apoio_clinico"]),
  is_primary: z.boolean().default(false),
  receives_alerts: z.boolean().default(true),
  access_level: z.enum(["leitura", "clinico", "completo"]).default("clinico"),
  notes: z.string().max(1000).optional()
});

const memberUpdateSchema = memberSchema.omit({ professional_id: true }).partial();
const unlinkSchema = z.object({
  reason: z.string().min(3).max(1000),
  replacement_member_id: uuid.optional()
});

const coordinationSchema = z.object({
  coordinator_member_id: uuid.nullable().optional(),
  priority: z.enum(["rotina", "prioritaria", "urgente"]).optional(),
  next_case_review_at: z.string().datetime().nullable().optional(),
  handoff_notes: z.string().max(4000).optional()
});

const handoffSchema = z.object({
  note: z.string().trim().min(3).max(4000)
});

const taskSchema = z.object({
  title: z.string().min(2).max(240),
  description: z.string().max(2000).optional(),
  assigned_member_id: uuid.nullable().optional(),
  due_at: z.string().datetime().nullable().optional(),
  priority: z.enum(["rotina", "prioritaria", "urgente"]).default("rotina")
});

const taskUpdateSchema = taskSchema.partial().extend({
  status: z.enum(["aberta", "concluida", "cancelada"]).optional()
});

router.get("/professionals", directory);
router.post("/professionals", validate({ body: professionalSchema }), create);
router.put("/professionals/:professionalId", validate({ params: professionalParam, body: professionalSchema.partial() }), update);
router.get("/care-teams", teams);
router.get("/patients/:id/care-team/audit", validate({ params: patientParam }), audit);
router.post("/patients/:id/team-members", validate({ params: patientParam, body: memberSchema }), addMember);
router.patch("/patients/:id/team-members/:memberId", validate({ params: memberParam, body: memberUpdateSchema }), updateMember);
router.delete("/patients/:id/team-members/:memberId", validate({ params: memberParam, body: unlinkSchema }), removeMember);
router.put("/patients/:id/care-coordination", validate({ params: patientParam, body: coordinationSchema }), updateCoordination);
router.post("/patients/:id/care-handoffs", validate({ params: patientParam, body: handoffSchema }), createHandoff);
router.post("/patients/:id/care-tasks", validate({ params: patientParam, body: taskSchema }), createTask);
router.patch("/patients/:id/care-tasks/:taskId", validate({ params: taskParam, body: taskUpdateSchema }), updateTask);
router.delete("/patients/:id/care-tasks/:taskId", validate({ params: taskParam }), removeTask);

export default router;
