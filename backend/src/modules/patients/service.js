import db from "../../config/db.js";
import { logger } from "../../config/logger.js";
import { ApiError } from "../../middleware/errorHandler.js";
import { classificarExameMedico, deveRejeitarUpload } from "../documents/medicalExamClassifier.js";
import { sincronizarDocumentoComPipeline } from "../documents/documentSync.js";

const INVALID_MEDICAL_DOCUMENT_MESSAGE = "⚠️ Este arquivo não parece ser um exame médico.\nNenhum dado clínico foi identificado no documento enviado.\nPor favor, envie um exame válido (laboratorial, de imagem ou molecular).";
const medicalUnitsRegex = /(?:\d+(?:[,.]\d+)?\s*(?:mg\/dL|g\/dL|U\/L|UI\/L|mmol\/L|ng\/mL|pg\/mL|mL\/min|mm3|\/mm3|10\^3\/uL|10\^6\/uL|x10\^3\/uL|x10\^6\/uL|mut\/Mb|cm|mm)\b|\d+(?:[,.]\d+)?\s*%)/i;
const clinicalTermsRegex = /\b(?:hemograma|laudo|resultado|resultados|patient|paciente|specimen|amostra|coleta|laboratorio|laboratório|hospital|oncologia|biopsia|biópsia|tomografia|pet\s*-?\s*ct|dicom|ressonancia|ressonância|imunohistoquimica|imuno-histoquimica|patologia|hematologia|bioquimica|bioquímica|crm|crf|leucocitos|leucócitos|hemoglobina|hematocrito|plaquetas|linfocitos|linfócitos|neutrofilos|neutrófilos|ldh|tgo|tgp|ast|alt|bilirrubina|amilase|lipase|pd\s*-?\s*l1|ctdna|tmb)\b/i;
const reportStructureRegex = /(?:crm|crf|cnpj|laborat[óo]rio|hospital|cl[ií]nica|material|m[ée]todo|resultado|refer[êe]ncia|valor\s+de\s+refer[êe]ncia|data\s+da\s+coleta|data\s+do\s+resultado)/i;

function textoLegivel(valor) {
  const limpo = String(valor || "")
    .replace(/[^\x20-\x7EÀ-ÿ\n\r]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (limpo.length < 3) return "";
  const letras = (limpo.match(/[A-Za-zÀ-ÿ]/g) || []).length;
  if (letras / limpo.length < 0.35) return "";
  return limpo;
}

function extrairTextoPdf(buffer) {
  const textoBruto = buffer.toString("latin1");
  const partes = [];

  for (const match of textoBruto.matchAll(/\(([^()\\]{2,})\)/g)) {
    const texto = textoLegivel(match[1].replace(/\\\(|\\\)/g, "").replace(/\\r|\\n/g, " "));
    if (texto) partes.push(texto);
  }

  for (const match of textoBruto.matchAll(/<([0-9A-Fa-f\s]{8,})>/g)) {
    const hex = match[1].replace(/\s/g, "");
    let decodificado = "";
    for (let i = 0; i + 1 < hex.length; i += 2) {
      const code = Number.parseInt(hex.slice(i, i + 2), 16);
      if (Number.isFinite(code) && ((code >= 32 && code <= 126) || code === 10 || code === 13)) {
        decodificado += String.fromCharCode(code);
      }
    }
    const texto = textoLegivel(decodificado);
    if (texto) partes.push(texto);
  }

  for (const match of textoBruto.matchAll(/\/(?:Title|Subject|Keywords|Author)\s*\(([^)]+)\)/gi)) {
    const texto = textoLegivel(match[1]);
    if (texto) partes.push(texto);
  }

  return [...new Set(partes)].join(" ").trim();
}

function decodeBase64Sample(content, fileName = "", mimeType = "") {
  try {
    const buffer = Buffer.from(content || "", "base64").subarray(0, 2 * 1024 * 1024);
    const extensao = String(fileName).split(".").pop()?.toLowerCase() || "";
    const ehPdf = mimeType === "application/pdf" || extensao === "pdf";
    if (ehPdf) return extrairTextoPdf(buffer);
    return buffer.toString("utf8");
  } catch {
    return "";
  }
}

function hasDicomMetadata(input) {
  try {
    const bytes = Buffer.from(input.content_base64 || "", "base64");
    const hasMagic = bytes.length > 132 && bytes.subarray(128, 132).toString("ascii") === "DICM";
    const hasDicomType = /dicom|dcm/i.test(`${input.mime_type} ${input.file_name}`);
    return hasMagic && hasDicomType;
  } catch {
    return false;
  }
}

async function validateMedicalDocumentUpload(input) {
  const decodedText = decodeBase64Sample(input.content_base64, input.file_name, input.mime_type);
  const extensao = String(input.file_name).split(".").pop()?.toLowerCase() || "";
  const searchableText = [
    input.extracted_text,
    JSON.stringify(input.structured_data || {}),
    JSON.stringify(input.extracted_biomarkers || []),
    JSON.stringify(input.critical_findings || []),
    decodedText,
  ]
    .filter(Boolean)
    .join(" ");

  const signals = [
    medicalUnitsRegex.test(searchableText) ? "valores laboratoriais com unidades médicas" : null,
    clinicalTermsRegex.test(searchableText) ? "termos clínicos reconhecidos" : null,
    reportStructureRegex.test(searchableText) ? "estrutura de relatório médico" : null,
    hasDicomMetadata(input) ? "metadados DICOM" : null,
  ].filter(Boolean);

  if (signals.length >= 2) return;

  const sinaisCliente = input.structured_data?.sinais_validacao;
  const classificacao = await classificarExameMedico({
    fileName: input.file_name,
    mimeType: input.mime_type,
    extensao,
    extractedText: searchableText,
    dicom: hasDicomMetadata(input),
    sinaisValidacao: Array.isArray(sinaisCliente) ? sinaisCliente : signals,
    biomarcadores: input.extracted_biomarkers,
    structuredData: input.structured_data,
  });

  if (!deveRejeitarUpload(classificacao)) return;

  logger.warn("Rejected non-medical patient document upload", {
    fileName: input.file_name,
    mimeType: input.mime_type,
    documentType: input.document_type,
    agente: classificacao.agente,
    motivo: classificacao.motivo,
  });
  throw new ApiError(400, "INVALID_MEDICAL_DOCUMENT", INVALID_MEDICAL_DOCUMENT_MESSAGE);
}

export async function listPatients(doctorId, { limit, offset }) {
  const rows = await db("patients").where({ doctor_id: doctorId }).orderBy("created_at", "desc").limit(limit).offset(offset);
  const [{ count }] = await db("patients").where({ doctor_id: doctorId }).count();
  return { rows, total: count };
}

export async function createPatient(doctorId, input) {
  const [patient] = await db("patients").insert({ ...input, demographics: JSON.stringify(input.demographics || {}), doctor_id: doctorId }).returning("*");
  await db("patient_state").insert(defaultPatientState(patient.id));
  return patient;
}

export async function getPatient(doctorId, id) {
  const patient = await db("patients").where({ id, doctor_id: doctorId }).first();
  if (!patient) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente nao encontrado");
  return patient;
}

export async function updatePatient(doctorId, id, input) {
  await getPatient(doctorId, id);
  const [patient] = await db("patients").where({ id }).update({ ...input, updated_at: db.fn.now() }).returning("*");
  return patient;
}

export async function getPatientState(doctorId, id) {
  await getPatient(doctorId, id);
  return db("patient_state").where({ patient_id: id }).first();
}

export async function getPatientSummary(doctorId, id) {
  const patient = await getPatient(doctorId, id);
  const snapshot = await db("biomarker_snapshots").where({ patient_id: id }).orderBy("calculated_at", "desc").first();
  const alerts = await db("alerts").where({ patient_id: id, is_resolved: false }).orderBy("created_at", "desc");
  return { patient, latestSnapshot: snapshot || null, activeAlerts: alerts };
}

export async function listPatientDocuments(doctorId, patientId) {
  await getPatient(doctorId, patientId);
  return db("patient_documents")
    .where({ patient_id: patientId, doctor_id: doctorId })
    .select(
      "id",
      "patient_id",
      "doctor_id",
      "file_name",
      "document_type",
      "mime_type",
      "size_bytes",
      "content_base64",
      "notes",
      "processing_status",
      "extracted_text",
      "structured_data",
      "extracted_biomarkers",
      "critical_findings",
      "clinical_summary",
      "ocr_version",
      "processed_at",
      "uploaded_at",
      "created_at",
      "updated_at"
    )
    .orderBy("uploaded_at", "desc");
}

export async function createPatientDocument(doctorId, patientId, input) {
  await getPatient(doctorId, patientId);
  await validateMedicalDocumentUpload(input);
  const [document] = await db("patient_documents")
    .insert({
      patient_id: patientId,
      doctor_id: doctorId,
      file_name: input.file_name,
      document_type: input.document_type || "outro",
      mime_type: input.mime_type,
      size_bytes: input.size_bytes || 0,
      content_base64: input.content_base64,
      notes: input.notes || null,
      processing_status: input.processing_status || "pending",
      extracted_text: input.extracted_text || null,
      structured_data: input.structured_data ? JSON.stringify(input.structured_data) : null,
      extracted_biomarkers: input.extracted_biomarkers ? JSON.stringify(input.extracted_biomarkers) : null,
      critical_findings: input.critical_findings ? JSON.stringify(input.critical_findings) : null,
      clinical_summary: input.clinical_summary || null,
      ocr_version: input.ocr_version || null,
      processed_at: input.processing_status === "processed" ? db.fn.now() : null
    })
    .returning([
      "id",
      "patient_id",
      "doctor_id",
      "file_name",
      "document_type",
      "mime_type",
      "size_bytes",
      "notes",
      "processing_status",
      "extracted_text",
      "structured_data",
      "extracted_biomarkers",
      "critical_findings",
      "clinical_summary",
      "ocr_version",
      "processed_at",
      "uploaded_at",
      "created_at",
      "updated_at"
    ]);
  if (input.processing_status === "processed" && input.extracted_biomarkers?.length) {
    try {
      await sincronizarDocumentoComPipeline(patientId, input);
    } catch (erro) {
      logger.warn("Failed to sync document to exam pipeline", { patientId, error: erro.message });
    }
  }
  return document;
}

export function defaultPatientState(patientId) {
  return {
    patient_id: patientId,
    state_vector: JSON.stringify([100, 80]),
    r: 0.025,
    k: 1000,
    delta: 0.0008,
    sigma: 1,
    rho: 0.05,
    eta: 75,
    mu: 0.01,
    alpha: 0.0003,
    p_matrix: JSON.stringify([[5, 0], [0, 5]]),
    q_matrix: JSON.stringify([[0.05, 0], [0, 0.05]]),
    r_matrix: JSON.stringify([[0.1, 0], [0, 0.1]]),
    mode: "single"
  };
}
