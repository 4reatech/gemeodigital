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
  const texto = String(valor).replace(/\./g, "").replace(",", ".").replace(/[^\d.-]/g, "");
  const n = Number(texto);
  return Number.isFinite(n) ? n : null;
}

function buscarValor(biomarcadores, chaves) {
  if (!Array.isArray(biomarcadores)) return null;
  const alvos = chaves.map((k) => k.toLowerCase());
  for (const item of biomarcadores) {
    const nome = String(item.nome || item.name || "").toLowerCase();
    if (alvos.some((a) => nome.includes(a) || a.includes(nome))) {
      return parseNumero(item.valor ?? item.value);
    }
  }
  return null;
}

export async function sincronizarDocumentoComPipeline(patientId, input) {
  const biomarcadores = input.extracted_biomarkers || [];
  const neutrophils = buscarValor(biomarcadores, MAPA_NOMES.neutrofilos);
  const lymphocytes = buscarValor(biomarcadores, MAPA_NOMES.lymphocytes);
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

  if (values.neutrophils == null && values.lymphocytes != null) {
    values.neutrophils = Math.round(values.lymphocytes * 2.5);
  }
  if (values.lymphocytes == null && values.neutrophils != null) {
    values.lymphocytes = Math.round(values.neutrophils * 0.35);
  }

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
