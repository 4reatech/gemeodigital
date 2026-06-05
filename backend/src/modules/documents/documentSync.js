import db from "../../config/db.js";
import { logger } from "../../config/logger.js";
import { enqueueExamProcessing } from "../exams/pipeline.js";

const MAPA_NOMES = {
  neutrofilos: ["neutrófilos", "neutrofilos", "neutrophils"],
  lymphocytes: ["linfócitos", "linfocitos", "lymphocytes"],
  ldh: ["ldh", "lactato desidrogenase"],
  hemoglobin: ["hemoglobina", "hb"],
  platelets: ["plaquetas", "platelets"],
  pd_l1: ["pd-l1", "pdl1", "pd l1"],
  ctdna: ["ctdna", "ct dna"],
};

function parseNumero(valor) {
  if (valor == null) return null;
  const match = String(valor).match(/-?\d[\d.,]*/)?.[0];
  if (!match) return null;
  let texto = match;
  if (texto.includes(",") && texto.includes(".")) {
    texto = texto.lastIndexOf(",") > texto.lastIndexOf(".")
      ? texto.replace(/\./g, "").replace(",", ".")
      : texto.replace(/,/g, "");
  } else if (texto.includes(",")) {
    texto = texto.replace(/\./g, "").replace(",", ".");
  } else if (/^-?\d{1,3}(?:\.\d{3})+$/.test(texto)) {
    texto = texto.replace(/\./g, "");
  }
  const n = Number(texto);
  return Number.isFinite(n) ? n : null;
}

function normalizarTexto(valor) {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function ehPercentual(item) {
  return String(`${item.unidade || item.unit || ""} ${item.valor || item.value || ""} ${item.tipo_valor || item.value_type || ""}`).includes("%")
    || String(item.tipo_valor || item.value_type || "").toLowerCase() === "percentual";
}

function ehAbsoluto(item) {
  const nome = normalizarTexto(item.nome || item.name);
  const unidade = normalizarTexto(item.unidade || item.unit);
  const numero = parseNumero(item.valor ?? item.value);
  const tipoValor = normalizarTexto(item.tipo_valor || item.value_type);
  return tipoValor === "absoluto" || nome.includes("abs") || unidade.includes("/mm") || unidade.includes("mm3") || unidade.includes("10^") || Boolean(numero && numero > 100);
}

function buscarValor(biomarcadores, chaves, opcoes = {}) {
  if (!Array.isArray(biomarcadores)) return null;
  const alvos = chaves.map(normalizarTexto);
  const candidatos = [];

  for (const item of biomarcadores) {
    const nome = normalizarTexto(item.nome || item.name);
    if (!nome) continue;
    if (!alvos.some((a) => nome.includes(a) || a.includes(nome))) continue;

    const absoluto = ehAbsoluto(item);
    const percentual = ehPercentual(item);
    let score = 1;
    if (alvos.some((a) => nome === a)) score += 2;
    if (absoluto) score += 3;
    if (percentual) score -= 2;
    candidatos.push({ item, score });
  }

  if (!candidatos.length) return null;
  candidatos.sort((a, b) => b.score - a.score);
  const escolhido = opcoes.preferirAbsoluto
    ? candidatos.find(({ item }) => ehAbsoluto(item) && !ehPercentual(item))?.item
    : candidatos[0].item;

  return escolhido ? parseNumero(escolhido.valor ?? escolhido.value) : null;
}

export async function sincronizarDocumentoComPipeline(patientId, input, sourceDocumentId = null) {
  const review = input.structured_data?.clinical_review || input.structured_data?.revisao_clinica;
  if (input.processing_status === "processed" && review?.confirmed !== true) {
    logger.warn("Document not synced: clinical review missing", { patientId, fileName: input.file_name });
    return null;
  }

  const biomarcadores = input.extracted_biomarkers || [];
  const neutrophils = buscarValor(biomarcadores, MAPA_NOMES.neutrofilos, { preferirAbsoluto: true });
  const lymphocytes = buscarValor(biomarcadores, MAPA_NOMES.lymphocytes, { preferirAbsoluto: true });
  const ldh = buscarValor(biomarcadores, MAPA_NOMES.ldh);
  const pdL1 = buscarValor(biomarcadores, MAPA_NOMES.pd_l1);
  const ctdna = buscarValor(biomarcadores, MAPA_NOMES.ctdna);

  if (neutrophils == null && lymphocytes == null && ldh == null) {
    return null;
  }

  const hemograma = await db("exam_types").where({ code: "hemograma" }).first();
  if (!hemograma) return null;

  const values = {};
  if (neutrophils != null) values.neutrophils = neutrophils;
  if (lymphocytes != null) values.lymphocytes = lymphocytes;
  if (ldh != null) values.ldh = ldh;
  if (pdL1 != null) values.pd_l1 = pdL1;
  if (ctdna != null) values.ctdna = ctdna;

  if (values.lymphocytes == null && values.neutrophils == null) {
    return null;
  }

  if (values.neutrophils == null || values.lymphocytes == null) {
    logger.warn("Document not synced to NLR pipeline: absolute neutrophils and lymphocytes are both required", {
      patientId,
      fileName: input.file_name
    });
    return null;
  }
  values.__clinical_review = {
    confirmed: true,
    source_document_id: sourceDocumentId,
    source_document: input.file_name,
    source: review?.source || "documento_revisado",
    confirmed_at: review?.confirmed_at || null,
  };

  const [exam] = await db("exams")
    .insert({
      patient_id: patientId,
      exam_type_id: hemograma.id,
      collected_at: db.fn.now(),
      values: JSON.stringify(values),
      is_processed: false,
    })
    .returning("*");

  enqueueExamProcessing(exam.id);
  logger.info("Document synced to exam pipeline", { patientId, examId: exam.id, fileName: input.file_name });
  return exam;
}
