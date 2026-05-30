/**
 * Valida paciente Coisinha (ou similar) no banco real.
 */
import { app } from "../app.js";
import request from "supertest";
import db from "../src/config/db.js";

async function main() {
  const login = await request(app)
    .post("/api/auth/login")
    .send({ email: "medico@gemeodigital.local", password: "Senha123!" });

  if (login.status !== 200) {
    console.error("Login falhou", login.body);
    process.exit(1);
  }

  const token = login.body.data.tokens.accessToken;
  const patients = await request(app).get("/api/patients?limit=100").set("Authorization", `Bearer ${token}`);
  const coisinha = patients.body.data.find((p) => /coisinha/i.test(p.name));

  if (!coisinha) {
    console.log("Paciente Coisinha não encontrado. Pacientes:", patients.body.data.map((p) => p.name));
    process.exit(1);
  }

  console.log("Paciente encontrado:", coisinha.name, coisinha.id);

  const docs = await request(app)
    .get(`/api/patients/${coisinha.id}/documents`)
    .set("Authorization", `Bearer ${token}`);

  const documentos = docs.body.data || [];
  console.log("Documentos:", documentos.length);

  documentos.forEach((doc) => {
    const bios = doc.extracted_biomarkers || [];
    console.log(`- ${doc.file_name}: ${bios.length} biomarcador(es)`);
    bios.slice(0, 6).forEach((b) => console.log(`    ${b.nome}: ${b.valor} ${b.unidade || ""}`));
  });

  const snapshot = await db("biomarker_snapshots")
    .where({ patient_id: coisinha.id })
    .orderBy("calculated_at", "desc")
    .first();

  console.log("Snapshot NLR/SIRI:", snapshot ? { nlr: snapshot.nlr, siri: snapshot.siri, level: snapshot.overall_alert_level } : "nenhum");

  const hemoglobina = documentos.flatMap((d) => d.extracted_biomarkers || []).find((b) => /hemoglobina/i.test(String(b.nome)));
  const leuc = documentos.flatMap((d) => d.extracted_biomarkers || []).find((b) => /leuc/i.test(String(b.nome)));
  const linf = documentos.flatMap((d) => d.extracted_biomarkers || []).find((b) => /linf/i.test(String(b.nome)));
  const plaq = documentos.flatMap((d) => d.extracted_biomarkers || []).find((b) => /plaq/i.test(String(b.nome)));

  const ok = Boolean(hemoglobina && leuc && linf && plaq);
  console.log(ok ? "OK: hemograma com 4 parâmetros principais" : "PENDENTE: reprocessar exame ou faltam biomarcadores");
  process.exit(ok ? 0 : 2);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
