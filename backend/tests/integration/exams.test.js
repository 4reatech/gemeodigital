import { afterAll, beforeAll, describe, expect, test } from "@jest/globals";
import request from "supertest";
import { app } from "../../app.js";
import db from "../../src/config/db.js";

const runIntegration = process.env.RUN_INTEGRATION === "1";
const suite = runIntegration ? describe : describe.skip;
const clinicalReview = {
  confirmed: true,
  confirmed_at: new Date("2026-01-01T12:00:00.000Z").toISOString(),
  confirmed_by_role: "medico_operador",
  source: "entrada_manual",
  items: [
    { nome: "Neutrófilos (absoluto)", valorConfirmado: "5200", unidade: "/mm3", origem: "digitado_manual", tipoValor: "absoluto" },
    { nome: "Linfócitos (absoluto)", valorConfirmado: "1200", unidade: "/mm3", origem: "digitado_manual", tipoValor: "absoluto" }
  ]
};

suite("exam pipeline integration", () => {
  let token;
  let patientId;

  beforeAll(async () => {
    await db.migrate.latest();
    await db.seed.run();
    const login = await request(app).post("/api/auth/login").send({ email: "medico@gemeodigital.local", password: "Senha123!" });
    token = login.body.data.tokens.accessToken;
    const patients = await request(app).get("/api/patients").set("Authorization", `Bearer ${token}`);
    patientId = patients.body.data[0].id;
  });

  afterAll(async () => {
    await db.destroy();
  });

  test("POST /api/patients/:id/exams stores values only with confirmed clinical review", async () => {
    const response = await request(app)
      .post(`/api/patients/${patientId}/exams`)
      .set("Authorization", `Bearer ${token}`)
      .send({ exam_type_code: "hemograma", values: { neutrophils: 5200, lymphocytes: 1200, ldh: 290, ldh_ref: 250 }, clinical_review: clinicalReview });
    expect(response.status).toBe(201);
    const exam = await db("exams").where({ id: response.body.data.id }).first();
    expect(exam.values.__clinical_review.confirmed).toBe(true);
    expect(exam.values.__clinical_review.source).toBe("entrada_manual");
  });

  test("POST /api/patients/:id/exams rejects values without clinical review", async () => {
    const response = await request(app)
      .post(`/api/patients/${patientId}/exams`)
      .set("Authorization", `Bearer ${token}`)
      .send({ exam_type_code: "hemograma", values: { neutrophils: 5200, lymphocytes: 1200 } });
    expect(response.status).toBe(400);
    expect(response.body.code).toBe("CLINICAL_REVIEW_REQUIRED");
  });

  test("exam with NLR > 5 creates level 3 alert", async () => {
    const response = await request(app)
      .post(`/api/patients/${patientId}/exams`)
      .set("Authorization", `Bearer ${token}`)
      .send({ exam_type_code: "hemograma", values: { neutrophils: 9000, lymphocytes: 1000, ldh: 300, ldh_ref: 250 }, clinical_review: clinicalReview });
    expect(response.status).toBe(201);
    await waitFor(async () => {
      const alert = await db("alerts").where({ patient_id: patientId, level: 3 }).orderBy("created_at", "desc").first();
      expect(alert).toBeTruthy();
    });
  }, 20000);

  test("tomography exam updates simulation trajectories", async () => {
    const response = await request(app)
      .post(`/api/patients/${patientId}/exams`)
      .set("Authorization", `Bearer ${token}`)
      .send({ exam_type_code: "tomografia", values: { tumor_burden: 140 }, clinical_review: clinicalReview });
    expect(response.status).toBe(201);
    await waitFor(async () => {
      const simulation = await db("simulation_trajectories").where({ patient_id: patientId, is_latest: true }).first();
      expect(simulation).toBeTruthy();
    }, 10000);
  }, 20000);
});

async function waitFor(assertion, timeout = 5000) {
  const start = Date.now();
  let lastError;
  while (Date.now() - start < timeout) {
    try {
      await assertion();
      return;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
  throw lastError;
}
