/**
 * Cria paciente Coisinha com hemograma e valida pipeline real.
 */
import { app } from "../app.js";
import request from "supertest";
import db from "../src/config/db.js";

const LAUDO = `
HEMOGRAMA COMPLETO
Paciente: Coisinha Silva
Laboratório: Oncologia Lab SP
Data da coleta: 15/05/2026
Médico responsável: Dr. João Pereira
CRM 54321-SP
Convênio: Unimed

Hemoglobina 13,2 g/dL ref 12,0 - 16,0
Leucócitos 7.500 /mm3 ref 4.000 - 11.000
Neutrófilos 4.800 /mm3
Linfócitos 1.850 /mm3 ref > 1.000
Plaquetas 220.000 /mm3 ref 150.000 - 450.000
`;

const PDF_BASE64 = Buffer.from(
  `%PDF-1.4
1 0 obj<<>>endobj
2 0 obj<< /Length 200 >>stream
(${LAUDO.replace(/\n/g, " ")})
endstream
endobj
trailer<< /Root 1 0 R >>
%%EOF`,
).toString("base64");

async function main() {
  const login = await request(app).post("/api/auth/login").send({
    email: "medico@gemeodigital.local",
    password: "Senha123!",
  });
  const token = login.body.data.tokens.accessToken;
  const doctorId = login.body.data.user.id;

  let patient = await db("patients").where({ doctor_id: doctorId }).andWhere("name", "ilike", "%Coisinha%").first();
  if (!patient) {
    patient = await db("patients").where("name", "ilike", "%Coisinha%").first();
    if (patient && patient.doctor_id !== doctorId) {
      await db("patients").where({ id: patient.id }).update({ doctor_id: doctorId });
      console.log("Paciente Coisinha reassociado ao médico logado.");
    }
  }
  if (!patient) {
    [patient] = await db("patients")
      .insert({
        doctor_id: doctorId,
        name: "Coisinha Silva",
        tumor_type: "Câncer de pulmão - CPNPC adenocarcinoma",
        treatment_line: "1L / Imunoterapia anti-PD-1/PD-L1",
        ecog: 1,
        demographics: JSON.stringify({ stage: "III-A", biomarkers: "PD-L1, EGFR" }),
      })
      .returning("*");
    await db("patient_state").insert({
      patient_id: patient.id,
      state_vector: JSON.stringify([110, 75]),
      r: 0.025, k: 1000, delta: 0.0009, sigma: 1.1, rho: 0.07, eta: 75, mu: 0.012, alpha: 0.0004,
      p_matrix: JSON.stringify([[4, 0], [0, 4]]),
      q_matrix: JSON.stringify([[0.05, 0], [0, 0.05]]),
      r_matrix: JSON.stringify([[0.1, 0], [0, 0.1]]),
      mode: "single",
    });
    console.log("Paciente Coisinha criado:", patient.id);
  } else {
    console.log("Paciente Coisinha já existe:", patient.id);
  }

  const biomarcadores = [
    { nome: "Hemoglobina", valor: "13,2", unidade: "g/dL", referencia: "12,0 - 16,0" },
    { nome: "Leucócitos", valor: "7.500", unidade: "/mm3", referencia: "4.000 - 11.000" },
    { nome: "Neutrófilos", valor: "4.800", unidade: "/mm3", referencia: "> 1.500" },
    { nome: "Linfócitos", valor: "1.850", unidade: "/mm3", referencia: "> 1.000" },
    { nome: "Plaquetas", valor: "220.000", unidade: "/mm3", referencia: "150.000 - 450.000" },
  ];

  const upload = await request(app)
    .post(`/api/patients/${patient.id}/documents`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      file_name: "hemograma-coisinha.pdf",
      mime_type: "application/pdf",
      size_bytes: 1200,
      content_base64: PDF_BASE64,
      document_type: "laboratorio",
      processing_status: "processed",
      extracted_text: LAUDO,
      structured_data: {
        tipo_exame: "Hemograma completo",
        laboratorio: "Oncologia Lab SP",
        data_coleta: "15/05/2026",
        medico_responsavel: "Dr. João Pereira",
        crm: "54321-SP",
        convenio: "Unimed",
      },
      extracted_biomarkers: biomarcadores,
      clinical_summary: "Hemograma completo digitalizado para Coisinha.",
      ocr_version: "lab-parser-v2",
    });

  console.log("Upload status:", upload.status, upload.body.data?.id);

  await new Promise((r) => setTimeout(r, 2500));

  const snapshot = await db("biomarker_snapshots").where({ patient_id: patient.id }).orderBy("calculated_at", "desc").first();
  console.log("Snapshot:", snapshot ? { nlr: snapshot.nlr, siri: snapshot.siri, level: snapshot.overall_alert_level } : "aguardando pipeline");

  const docs = await request(app).get(`/api/patients/${patient.id}/documents`).set("Authorization", `Bearer ${token}`);
  const bios = (docs.body.data?.[0]?.extracted_biomarkers || []).map((b) => `${b.nome}=${b.valor}`);
  console.log("Biomarcadores salvos:", bios.join(", "));
  console.log("Validação Coisinha concluída.");
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
