/**
 * Validação E2E com usuário real do banco: login -> classificador -> upload PDF/imagem -> listagem.
 * Uso: node scripts/e2e-exam-digitization.js
 */
import { app } from "../app.js";
import request from "supertest";

const PDF_TEXTO =
  "Paciente Ana Souza. Hemograma completo. Hemoglobina 13.2 g/dL. Leucócitos 7500 /mm3. Plaquetas 220000 /mm3. Valor de referência. CRM 98765. Hospital Oncologia.";

const IMAGEM_OCR_TEXTO =
  "HEMOGRAMA COMPLETO\nHemoglobina 11,8g/dL 12,0 a 16,0\nLeucócitos 7 500/mm3 4 000 a 10 000\nNeutrófilos 62% 4 650/mm3 40 a 75 1 500 a 7 000\nLinfócitos 28% 2 100/mm3 20 a 45 1 000 a 4 800\nPlaquetas 210 000/mm3 150 000 a 450 000\nCRM 12345";

const PDF_LAUDO_BASE64 = Buffer.from(
  `%PDF-1.4
1 0 obj<<>>endobj
2 0 obj<< /Length 180 >>stream
(${PDF_TEXTO})
endstream
endobj
trailer<< /Root 1 0 R >>
%%EOF`,
).toString("base64");

// PNG transparente mínimo; o OCR já foi executado no cliente e enviado em extracted_text.
const PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/p9sAAAAASUVORK5CYII=";

function assert(condicao, mensagem, contexto) {
  if (condicao) return;
  console.error(mensagem, contexto || "");
  process.exit(1);
}

function biomarcador(classificacao, nome) {
  return classificacao.body.data.biomarcadores?.find((item) => item.nome === nome);
}

async function classificar(token, payload) {
  const resposta = await request(app)
    .post("/api/documents/classify-medical-exam")
    .set("Authorization", `Bearer ${token}`)
    .send(payload);
  assert(resposta.status === 200, "Falha na classificação", { status: resposta.status, body: resposta.body });
  return resposta;
}

async function uploadDocumento(token, patient, input) {
  const upload = await request(app)
    .post(`/api/patients/${patient.id}/documents`)
    .set("Authorization", `Bearer ${token}`)
    .send(input);

  assert(upload.status === 201 || upload.status === 200, "Falha no upload", { status: upload.status, body: upload.body });
  return upload.body.data;
}

async function main() {
  const login = await request(app)
    .post("/api/auth/login")
    .send({ email: "medico@gemeodigital.local", password: "Senha123!" });

  assert(login.status === 200, "Falha no login", { status: login.status, body: login.body });

  const token = login.body.data.tokens.accessToken;
  const user = login.body.data.user;
  console.log("Login OK — usuário:", user.email, user.name);

  const patients = await request(app).get("/api/patients").set("Authorization", `Bearer ${token}`);
  const patient = patients.body.data?.[0];
  assert(patient, "Nenhum paciente no banco para o médico.");
  console.log("Paciente:", patient.name, patient.id);

  const pdfClassificacao = await classificar(token, {
    file_name: "laudo-hemograma-e2e.pdf",
    mime_type: "application/pdf",
    extensao: "pdf",
    extracted_text: PDF_TEXTO,
  });
  assert(pdfClassificacao.body.data.ehExameMedico, "PDF de laudo deveria ser aceito", pdfClassificacao.body.data);
  assert(biomarcador(pdfClassificacao, "Hemoglobina")?.valor === "13,2", "Hemoglobina do PDF divergente", pdfClassificacao.body.data);
  assert(biomarcador(pdfClassificacao, "Leucócitos")?.valor === "7.500", "Leucócitos do PDF divergente", pdfClassificacao.body.data);

  const imagemClassificacao = await classificar(token, {
    file_name: "hemograma-ocr-e2e.png",
    mime_type: "image/png",
    extensao: "png",
    extracted_text: IMAGEM_OCR_TEXTO,
  });
  assert(imagemClassificacao.body.data.ehExameMedico, "Imagem de hemograma deveria ser aceita", imagemClassificacao.body.data);
  assert(biomarcador(imagemClassificacao, "Hemoglobina")?.valor === "11,8", "Hemoglobina da imagem divergente", imagemClassificacao.body.data);
  assert(biomarcador(imagemClassificacao, "Neutrófilos (abs.)")?.valor === "4.650", "Neutrófilos absolutos divergentes", imagemClassificacao.body.data);
  assert(biomarcador(imagemClassificacao, "Linfócitos")?.unidade === "%", "Linfócitos percentuais não separados", imagemClassificacao.body.data);
  assert(biomarcador(imagemClassificacao, "Linfócitos (abs.)")?.valor === "2.100", "Linfócitos absolutos divergentes", imagemClassificacao.body.data);
  assert(biomarcador(imagemClassificacao, "Plaquetas")?.valor === "210.000", "Plaquetas da imagem divergentes", imagemClassificacao.body.data);

  const invalido = await classificar(token, {
    file_name: "contrato.pdf",
    mime_type: "application/pdf",
    extensao: "pdf",
    extracted_text: "Contrato de locação residencial entre as partes, cláusulas de pagamento e assinatura.",
  });
  assert(!invalido.body.data.ehExameMedico && invalido.body.data.confianca >= 0.55, "Contrato deveria ser rejeitado", invalido.body.data);

  const pdfUpload = await uploadDocumento(token, patient, {
    file_name: `e2e-hemograma-pdf-${Date.now()}.pdf`,
    mime_type: "application/pdf",
    size_bytes: Buffer.byteLength(PDF_LAUDO_BASE64, "base64"),
    content_base64: PDF_LAUDO_BASE64,
    document_type: "laboratorio",
    processing_status: "processed",
    extracted_text: PDF_TEXTO,
    structured_data: pdfClassificacao.body.data.structuredData,
    extracted_biomarkers: pdfClassificacao.body.data.biomarcadores,
    clinical_summary: "Hemograma PDF E2E indexado.",
    ocr_version: "e2e-pdfjs-text-v2",
  });

  const imagemUpload = await uploadDocumento(token, patient, {
    file_name: `e2e-hemograma-imagem-${Date.now()}.png`,
    mime_type: "image/png",
    size_bytes: Buffer.byteLength(PNG_BASE64, "base64"),
    content_base64: PNG_BASE64,
    document_type: "laboratorio",
    processing_status: "processed",
    extracted_text: IMAGEM_OCR_TEXTO,
    structured_data: imagemClassificacao.body.data.structuredData,
    extracted_biomarkers: imagemClassificacao.body.data.biomarcadores,
    clinical_summary: "Hemograma imagem/OCR E2E indexado.",
    ocr_version: "e2e-tesseract-ocr-v2",
  });

  const docs = await request(app)
    .get(`/api/patients/${patient.id}/documents`)
    .set("Authorization", `Bearer ${token}`);

  const salvos = [pdfUpload.id, imagemUpload.id].map((id) => docs.body.data?.find((d) => d.id === id));
  assert(salvos.every(Boolean), "Documentos enviados não apareceram na listagem", { ids: [pdfUpload.id, imagemUpload.id] });
  assert(salvos[0].extracted_biomarkers?.length >= 2, "PDF salvo sem biomarcadores esperados", salvos[0]);
  assert(salvos[1].extracted_biomarkers?.length >= 6, "Imagem salva sem biomarcadores esperados", salvos[1]);

  console.log("Classificação PDF OK — Hb:", biomarcador(pdfClassificacao, "Hemoglobina")?.valor, "Leucócitos:", biomarcador(pdfClassificacao, "Leucócitos")?.valor);
  console.log("Classificação imagem OK — Hb:", biomarcador(imagemClassificacao, "Hemoglobina")?.valor, "Linf abs:", biomarcador(imagemClassificacao, "Linfócitos (abs.)")?.valor);
  console.log("Rejeição de não exame OK — agente:", invalido.body.data.agente);
  console.log("Uploads OK — documentos:", pdfUpload.id, imagemUpload.id);
  console.log("E2E concluído com sucesso para usuário real do banco.");
  process.exit(0);
}

main().catch((erro) => {
  console.error(erro);
  process.exit(1);
});
