import { afterAll, beforeAll, describe, expect, test } from "@jest/globals";
import request from "supertest";
import { app } from "../../app.js";
import db from "../../src/config/db.js";

const runIntegration = process.env.RUN_INTEGRATION === "1";
const suite = runIntegration ? describe : describe.skip;

suite("clinical care teams integration", () => {
  let token;
  let patientId;
  let ownerMemberId;
  let supportMemberId;
  let replacementMemberId;
  const createdProfessionalIds = [];
  const startedAt = new Date();

  beforeAll(async () => {
    await db.migrate.latest();
    await db.seed.run();
    const login = await request(app).post("/api/auth/login").send({ email: "medico@gemeodigital.local", password: "Senha123!" });
    token = login.body.data.tokens.accessToken;
    const teams = await request(app).get("/api/care-teams").set("Authorization", `Bearer ${token}`);
    patientId = teams.body.data[0].patient.id;
    ownerMemberId = teams.body.data[0].members.find((member) => member.care_role === "proprietario").id;
  });

  afterAll(async () => {
    if (patientId && ownerMemberId) {
      await db("patient_care_coordination").where({ patient_id: patientId }).update({ coordinator_member_id: ownerMemberId });
      await db("care_team_tasks").where({ patient_id: patientId, title: "Revisar exame de integracao" }).delete();
      await db("care_team_audit_events").where({ patient_id: patientId }).where("created_at", ">=", startedAt).delete();
    }
    if (createdProfessionalIds.length) await db("clinical_professionals").whereIn("id", createdProfessionalIds).delete();
    await db.destroy();
  });

  test("creates directory professionals and links them to a patient", async () => {
    const unique = Date.now();
    const support = await request(app).post("/api/professionals").set("Authorization", `Bearer ${token}`).send({
      name: "Medico Apoio Integracao",
      email: `apoio-${unique}@teste.local`,
      specialty: "Radiologia",
      professional_type: "medico"
    });
    expect(support.status).toBe(201);
    createdProfessionalIds.push(support.body.data.id);

    const replacement = await request(app).post("/api/professionals").set("Authorization", `Bearer ${token}`).send({
      name: "Medico Substituto Integracao",
      email: `substituto-${unique}@teste.local`,
      specialty: "Oncologia",
      professional_type: "medico"
    });
    createdProfessionalIds.push(replacement.body.data.id);

    const linked = await request(app).post(`/api/patients/${patientId}/team-members`).set("Authorization", `Bearer ${token}`).send({
      professional_id: support.body.data.id,
      care_role: "radiologista",
      is_primary: false,
      receives_alerts: true,
      access_level: "clinico"
    });
    expect(linked.status).toBe(201);
    supportMemberId = linked.body.data.id;

    const linkedReplacement = await request(app).post(`/api/patients/${patientId}/team-members`).set("Authorization", `Bearer ${token}`).send({
      professional_id: replacement.body.data.id,
      care_role: "medico_assistente",
      is_primary: false,
      receives_alerts: true,
      access_level: "clinico"
    });
    replacementMemberId = linkedReplacement.body.data.id;
  });

  test("protects the record owner from accidental unlink", async () => {
    const response = await request(app)
      .delete(`/api/patients/${patientId}/team-members/${ownerMemberId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ reason: "teste de protecao" });
    expect(response.status).toBe(409);
    expect(response.body.code).toBe("OWNER_MEMBER_PROTECTED");
  });

  test("requires replacement and reassigns open responsibilities", async () => {
    await request(app).put(`/api/patients/${patientId}/care-coordination`).set("Authorization", `Bearer ${token}`).send({
      coordinator_member_id: supportMemberId,
      priority: "prioritaria"
    });
    await request(app).post(`/api/patients/${patientId}/care-tasks`).set("Authorization", `Bearer ${token}`).send({
      title: "Revisar exame de integracao",
      assigned_member_id: supportMemberId,
      priority: "prioritaria"
    });

    const blocked = await request(app)
      .delete(`/api/patients/${patientId}/team-members/${supportMemberId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ reason: "fim da cobertura" });
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe("REPLACEMENT_REQUIRED");

    const unlinked = await request(app)
      .delete(`/api/patients/${patientId}/team-members/${supportMemberId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({ reason: "fim da cobertura", replacement_member_id: replacementMemberId });
    expect(unlinked.status).toBe(200);

    const task = await db("care_team_tasks").where({ patient_id: patientId, title: "Revisar exame de integracao" }).orderBy("created_at", "desc").first();
    expect(task.assigned_member_id).toBe(replacementMemberId);
  });
});
