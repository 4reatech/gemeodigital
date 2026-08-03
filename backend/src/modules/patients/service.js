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

  if (hasDicomMetadata(input) || (medicalUnitsRegex.test(searchableText) && clinicalTermsRegex.test(searchableText))) return;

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

function jsonObject(value) {
  if (!value) return {};
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function asArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function revisaoClinica(input) {
  const structuredData = jsonObject(input.structured_data);
  const review = jsonObject(structuredData.clinical_review || structuredData.revisao_clinica);
  return review;
}

function documentoProcessadoConfirmado(input) {
  if (input.processing_status !== "processed") return true;
  const review = revisaoClinica(input);
  return review.confirmed === true && Array.isArray(review.items) && review.items.length > 0;
}

function rastreabilidadeValores(input) {
  const review = revisaoClinica(input);
  const items = Array.isArray(review.items) ? review.items : [];
  return {
    confirmed: review.confirmed === true,
    confirmed_at: review.confirmed_at || null,
    confirmed_by_role: review.confirmed_by_role || null,
    source: review.source || null,
    values: items.map((item) => ({
      nome: item.nome || item.name,
      valor_original: item.valorOriginal ?? item.original_value ?? null,
      valor_confirmado: item.valorConfirmado ?? item.confirmed_value ?? item.valor ?? null,
      unidade: item.unidade || item.unit || null,
      origem: item.origem || item.source_origin || "nao_informada",
      tipo_valor: item.tipoValor || item.value_type || null,
      trecho_original: item.trechoOriginal || item.source_excerpt || null,
    })),
  };
}

function criticidadeDeItem(item) {
  if (typeof item === "string") return "atencao";
  if (!item || typeof item !== "object") return "";
  if (item.critico === true || item.critical === true) return "critico";
  return String(item.criticidade || item.criticality || "").toLowerCase();
}

function descricaoDeItem(item) {
  if (typeof item === "string") return item;
  if (!item || typeof item !== "object") return "";
  return String(item.descricao || item.description || item.nome || item.name || "").trim();
}

function biomarcadorAlterado(item) {
  if (!item || typeof item !== "object") return false;
  const criticidade = criticidadeDeItem(item);
  if (criticidade === "critico" || criticidade === "atencao") return true;
  const revisadoPorHumano = Boolean(item.origem_valor || item.source_origin || item.tipo_valor || item.trecho_original);
  if (criticidade === "estavel" && revisadoPorHumano) return false;
  if (typeof item.critico === "boolean" || typeof item.critical === "boolean") {
    return item.critico === true || item.critical === true;
  }
  const status = String(item.status || "").toUpperCase();
  return status === "ABAIXO" || status === "ACIMA";
}

function calcularRiscoDocumento(input) {
  const structuredData = jsonObject(input.structured_data);
  const riscoClinico = jsonObject(structuredData.risco_clinico || structuredData.riscoClinico);
  const biomarcadores = asArray(input.extracted_biomarkers);
  const achados = [
    ...asArray(input.critical_findings),
    ...asArray(structuredData.achados_criticos)
  ];

  const alterados = biomarcadores.filter(biomarcadorAlterado);
  const criticos = [...alterados, ...achados].filter((item) => criticidadeDeItem(item) === "critico");
  const atencao = [...alterados, ...achados].filter((item) => criticidadeDeItem(item) === "atencao");
  let nivel = Number(riscoClinico.nivel || 0);
  if (!Number.isFinite(nivel) || nivel < 0) nivel = 0;

  if (!nivel) {
    if (criticos.length >= 2) nivel = 3;
    else if (criticos.length >= 1 || alterados.length >= 2 || atencao.length >= 2) nivel = 2;
    else if (alterados.length >= 1 || atencao.length >= 1) nivel = 1;
  }

  nivel = Math.max(0, Math.min(3, Math.round(nivel)));
  return { nivel, riscoClinico, biomarcadoresAlterados: alterados, achadosRelevantes: achados.filter((item) => criticidadeDeItem(item) || typeof item === "string") };
}

function contextoAlertaDocumento(input, riscoCalculado) {
  const structuredData = jsonObject(input.structured_data);
  const tipo = structuredData.tipo_exame || structuredData.tipoExame || input.document_type || "documento clínico";
  const resumo = riscoCalculado.riscoClinico.resumo || input.clinical_summary;
  if (resumo) return `Alerta nível ${riscoCalculado.nivel} por laudo (${tipo}): ${resumo}`;

  const achado = riscoCalculado.achadosRelevantes.map(descricaoDeItem).find(Boolean);
  if (achado) return `Alerta nível ${riscoCalculado.nivel} por laudo (${tipo}): ${achado}`;

  return `Alerta nível ${riscoCalculado.nivel} por laudo digitalizado (${tipo}).`;
}

async function criarAlertaDeDocumento(doctorId, patientId, document, input) {
  const riscoCalculado = calcularRiscoDocumento(input);
  if (riscoCalculado.nivel < 1) return null;

  const triggerType = riscoCalculado.nivel === 3
    ? "document_level_3"
    : riscoCalculado.nivel === 2
      ? "document_confluence"
      : "document_isolated_change";

  const [alert] = await db("alerts")
    .insert({
      patient_id: patientId,
      doctor_id: doctorId,
      biomarker_snapshot_id: null,
      level: riscoCalculado.nivel,
      trigger_type: triggerType,
      trigger_data: JSON.stringify({
        document_id: document.id,
        file_name: input.file_name,
        document_type: input.document_type,
        tipo_exame: jsonObject(input.structured_data).tipo_exame || jsonObject(input.structured_data).tipoExame || null,
        risco_clinico: riscoCalculado.riscoClinico,
        biomarcadores_alterados: riscoCalculado.biomarcadoresAlterados,
        achados_relevantes: riscoCalculado.achadosRelevantes,
      }),
      clinical_context: contextoAlertaDocumento(input, riscoCalculado)
    })
    .returning("*");

  return alert;
}

function numeroNivel(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function clinicalStatusFromLevel(patient, level) {
  if (level >= 3) return "critico";
  if (level >= 2) return "risco-biologico";
  if (level >= 1) return "monitoramento";
  if (!patient.is_active) return "estavel";
  if (Number(patient.ecog || 0) >= 3) return "critico";
  if (Number(patient.ecog || 0) >= 2) return "monitoramento";
  return "estavel";
}

function riskScoreFromLevel(patient, level, status) {
  if (level >= 3) return 9;
  if (level === 2) return 7;
  if (level === 1) return 5;
  if (status === "critico") return 8;
  if (status === "risco-biologico") return 7;
  if (status === "monitoramento" || status === "atencao") return 5;
  return Math.max(1, Math.min(4, Number(patient.ecog || 0) + 2));
}

async function enriquecerPacienteComEstadoClinico(doctorId, patient) {
  const [snapshot, activeAlert] = await Promise.all([
    db("biomarker_snapshots").where({ patient_id: patient.id }).orderBy("calculated_at", "desc").first(),
    db("alerts")
      .where({ patient_id: patient.id, doctor_id: doctorId, is_resolved: false })
      .orderBy("level", "desc")
      .orderBy("created_at", "desc")
      .first()
  ]);

  const level = Math.max(
    numeroNivel(activeAlert?.level),
    numeroNivel(snapshot?.overall_alert_level),
    numeroNivel(snapshot?.nlr_alert_level)
  );
  const clinicalStatus = clinicalStatusFromLevel(patient, level);
  const summary = activeAlert?.clinical_context
    || (level >= 3 ? "Paciente com alerta nível 3 ativo." : level >= 1 ? `Paciente com alerta nível ${level} ativo.` : "Paciente sem alerta crítico ativo.");

  return {
    ...patient,
    clinical_status: clinicalStatus,
    risk_score: riskScoreFromLevel(patient, level, clinicalStatus),
    clinical_summary: summary,
    latest_alert_level: level
  };
}

export async function listPatients(doctorId, { limit, offset }) {
  const rows = await db("patients").where({ doctor_id: doctorId }).orderBy("created_at", "desc").limit(limit).offset(offset);
  const [{ count }] = await db("patients").where({ doctor_id: doctorId }).count();
  return { rows: await Promise.all(rows.map((patient) => enriquecerPacienteComEstadoClinico(doctorId, patient))), total: count };
}

export async function createPatient(doctorId, input) {
  const [patient] = await db("patients").insert({ ...input, demographics: JSON.stringify(input.demographics || {}), doctor_id: doctorId }).returning("*");
  await db("patient_state").insert(defaultPatientState(patient.id));
  return patient;
}

export async function getPatient(doctorId, id) {
  const patient = await db("patients").where({ id, doctor_id: doctorId }).first();
  if (!patient) throw new ApiError(404, "PATIENT_NOT_FOUND", "Paciente não encontrado");
  return enriquecerPacienteComEstadoClinico(doctorId, patient);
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
      "review_status",
      "reviewed_at",
      "value_traceability",
      "processed_at",
      "uploaded_at",
      "created_at",
      "updated_at"
    )
    .orderBy("uploaded_at", "desc");
}

export async function createPatientDocument(doctorId, patientId, input) {
  await getPatient(doctorId, patientId);
  if (!documentoProcessadoConfirmado(input)) {
    throw new ApiError(
      400,
      "CLINICAL_REVIEW_REQUIRED",
      "Confirme a revisão clínica dos valores antes de salvar o documento processado."
    );
  }
  await validateMedicalDocumentUpload(input);
  const review = revisaoClinica(input);
  const traceability = rastreabilidadeValores(input);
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
      review_status: input.processing_status === "processed" ? "confirmed" : "pending",
      reviewed_at: input.processing_status === "processed" ? (review.confirmed_at || db.fn.now()) : null,
      value_traceability: JSON.stringify(traceability),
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
      "review_status",
      "reviewed_at",
      "value_traceability",
      "processed_at",
      "uploaded_at",
      "created_at",
      "updated_at"
    ]);
  if (input.processing_status === "processed" && input.extracted_biomarkers?.length) {
    try {
      await sincronizarDocumentoComPipeline(patientId, input, document.id);
    } catch (erro) {
      logger.warn("Failed to sync document to exam pipeline", { patientId, error: erro.message });
    }
  }
  if (input.processing_status === "processed") {
    try {
      await criarAlertaDeDocumento(doctorId, patientId, document, input);
    } catch (erro) {
      logger.warn("Failed to create document alert", { patientId, documentId: document.id, error: erro.message });
    }
  }
  return document;
}

export async function deletePatientDocument(doctorId, patientId, documentId) {
  await getPatient(doctorId, patientId);

  return db.transaction(async (trx) => {
    const document = await trx("patient_documents")
      .where({ id: documentId, patient_id: patientId, doctor_id: doctorId })
      .first();

    if (!document) throw new ApiError(404, "DOCUMENT_NOT_FOUND", "Documento não encontrado");

    const linkedExams = await trx("exams")
      .where({ patient_id: patientId })
      .where((builder) => {
        builder
          .whereRaw("values->'__clinical_review'->>'source_document_id' = ?", [documentId])
          .orWhereRaw("values->'__clinical_review'->>'source_document' = ?", [document.file_name]);
      })
      .select("id");
    const examIds = linkedExams.map((exam) => exam.id);

    const linkedSnapshots = examIds.length
      ? await trx("biomarker_snapshots").whereIn("exam_id", examIds).select("id")
      : [];
    const snapshotIds = linkedSnapshots.map((snapshot) => snapshot.id);

    await trx("alerts")
      .where({ patient_id: patientId, doctor_id: doctorId })
      .where((builder) => {
        builder
          .whereRaw("trigger_data->>'document_id' = ?", [documentId])
          .orWhere((nested) => {
            nested
              .where("trigger_type", "like", "document_%")
              .whereRaw("trigger_data->>'file_name' = ?", [document.file_name]);
          });
        if (snapshotIds.length) builder.orWhereIn("biomarker_snapshot_id", snapshotIds);
      })
      .delete();

    if (snapshotIds.length) {
      if (await trx.schema.hasTable("patient_learning_events")) {
        await trx("patient_learning_events")
          .where({ patient_id: patientId })
          .where((builder) => {
            builder.whereIn("biomarker_snapshot_id", snapshotIds).orWhereIn("previous_snapshot_id", snapshotIds);
          })
          .delete();
      }
      await trx("biomarker_snapshots").whereIn("id", snapshotIds).delete();
    }

    if (examIds.length) await trx("exams").whereIn("id", examIds).delete();
    await trx("patient_documents").where({ id: documentId }).delete();

    return {
      id: documentId,
      deleted: true,
      related_exams_removed: examIds.length,
      related_snapshots_removed: snapshotIds.length
    };
  });
}

export async function listPatientSymptoms(doctorId, patientId) {
  await getPatient(doctorId, patientId);
  return db("patient_symptom_records")
    .where({ patient_id: patientId, doctor_id: doctorId })
    .select(
      "id",
      "patient_id",
      "doctor_id",
      "symptom_name",
      "intensity",
      "observation",
      "recorded_at",
      "source",
      "created_at",
      "updated_at"
    )
    .orderBy("recorded_at", "desc")
    .limit(50);
}

export async function createPatientSymptom(doctorId, patientId, input) {
  await getPatient(doctorId, patientId);
  const [symptom] = await db("patient_symptom_records")
    .insert({
      patient_id: patientId,
      doctor_id: doctorId,
      symptom_name: input.symptom_name,
      intensity: input.intensity,
      observation: input.observation || null,
      recorded_at: input.recorded_at || db.fn.now(),
      source: input.source || "painel_paciente"
    })
    .returning([
      "id",
      "patient_id",
      "doctor_id",
      "symptom_name",
      "intensity",
      "observation",
      "recorded_at",
      "source",
      "created_at",
      "updated_at"
    ]);
  return symptom;
}

export function defaultPatientState(patientId) {
  return {
    patient_id: patientId,
    state_vector: JSON.stringify([92, 8, 80]),
    r: 0.025,
    k: 1000,
    delta: 0.0008,
    sigma: 1,
    rho: 0.05,
    eta: 75,
    mu: 0.01,
    alpha: 0.0003,
    beta_inflammation: 0.015,
    gamma_inflammation: 0.08,
    inflammation_eta: 75,
    inflammation_immune_feedback: 0.012,
    p_matrix: JSON.stringify([[5, 0, 0], [0, 3, 0], [0, 0, 5]]),
    q_matrix: JSON.stringify([[0.05, 0, 0], [0, 0.03, 0], [0, 0, 0.05]]),
    r_matrix: JSON.stringify([[0.1, 0], [0, 0.1]]),
    mode: "pseudo_progression"
  };
}
