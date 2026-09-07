import bcrypt from "bcryptjs";
import dotenv from "dotenv";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import knex from "knex";

dotenv.config();

const sslMode = process.env.DATABASE_SSL || "disable";
const db = knex({
  client: "pg",
  connection: sslMode === "disable"
    ? process.env.DATABASE_URL
    : {
        connectionString: process.env.DATABASE_URL,
        ssl: { rejectUnauthorized: sslMode === "verify-full" }
      },
  searchPath: [process.env.DB_SCHEMA || "gemeo_app"]
});

const REQUIRED_CONFIRMATION = "CREATE_SYNTHETIC_PILOT_ACCOUNTS";
const SOURCE_EMAIL = process.env.PILOT_SOURCE_EMAIL || "";
const SOURCE_PATIENT_NAME = process.env.PILOT_SOURCE_PATIENT || "";
const PASSWORD = process.env.PILOT_TEST_PASSWORD || "";
const ACCOUNT_COUNT = 7;
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const defaultBundlePath = path.join(scriptDir, "fixtures", "pilot-breast-cancer-source.json");
const sourceBundlePath = process.env.PILOT_SOURCE_BUNDLE_PATH || defaultBundlePath;

function assertConfiguration() {
  if (process.env.PILOT_PROVISION_CONFIRM !== REQUIRED_CONFIRMATION) {
    throw new Error(`Defina PILOT_PROVISION_CONFIRM=${REQUIRED_CONFIRMATION} para executar o provisionamento.`);
  }
  if (PASSWORD.length < 8) throw new Error("PILOT_TEST_PASSWORD deve possuir ao menos 8 caracteres.");
}

function parsedJson(value, fallback = {}) {
  if (value == null) return fallback;
  if (typeof value === "object") return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function escapedRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function replaceSyntheticIdentity(value, targetName) {
  if (value == null) return value;
  if (typeof value === "string") {
    const sourceIdentifiers = SOURCE_PATIENT_NAME
      ? [SOURCE_PATIENT_NAME, SOURCE_PATIENT_NAME.split(/\s+/)[0], SOURCE_PATIENT_NAME.toUpperCase().replaceAll(" ", "_")]
      : [];
    const withoutSourceIdentity = sourceIdentifiers.reduce(
      (current, identifier) => current.replace(new RegExp(escapedRegExp(identifier), "gi"), targetName),
      value
    );
    return withoutSourceIdentity
      .replace(/paciente fonte sint[eé]tico/gi, targetName)
      .replace(/paciente_fonte_sint[eé]tico/gi, targetName.toUpperCase().replaceAll(" ", "_"));
  }
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map((item) => replaceSyntheticIdentity(item, targetName));
  if (typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replaceSyntheticIdentity(item, targetName)]));
  }
  return value;
}

function cloneContentBase64(document, targetName) {
  if (!String(document.mime_type || "").startsWith("text/")) return document.content_base64;
  try {
    const decoded = Buffer.from(document.content_base64, "base64").toString("utf8");
    return Buffer.from(replaceSyntheticIdentity(decoded, targetName), "utf8").toString("base64");
  } catch {
    return document.content_base64;
  }
}

function syntheticDemographics(source, accountNumber) {
  const demographics = { ...parsedJson(source.demographics) };
  delete demographics.cpf;
  delete demographics.email;
  return {
    ...demographics,
    synthetic: true,
    clinical_use_prohibited: true,
    pilot_account: accountNumber,
    provenance: "Cópia sintética controlada de um caso demonstrativo de câncer de mama"
  };
}

async function databaseSourceData() {
  if (!SOURCE_EMAIL || !SOURCE_PATIENT_NAME) {
    throw new Error("Conta e paciente-fonte não configurados; usando o pacote sintético versionado.");
  }
  const doctor = await db("users").whereRaw("lower(email) = lower(?)", [SOURCE_EMAIL]).first();
  if (!doctor) throw new Error(`Conta-fonte não encontrada: ${SOURCE_EMAIL}`);

  const patient = await db("patients")
    .where({ doctor_id: doctor.id })
    .whereRaw("lower(name) = lower(?)", [SOURCE_PATIENT_NAME])
    .first();
  if (!patient) throw new Error(`Paciente-fonte não encontrado: ${SOURCE_PATIENT_NAME}`);

  const documents = await db("patient_documents")
    .where({ patient_id: patient.id, doctor_id: doctor.id, review_status: "confirmed" })
    .where("file_name", "like", "SIMULACAO_DEMO_%")
    .orderBy("uploaded_at");
  const images = documents.filter((document) => document.document_type === "imagem");
  if (documents.length < 6 || images.length < 2) {
    throw new Error(`Caso-fonte incompleto: ${documents.length} documentos e ${images.length} imagens confirmadas.`);
  }

  const exams = await db("exams as exam")
    .join("exam_types as type", "type.id", "exam.exam_type_id")
    .where("exam.patient_id", patient.id)
    .select("exam.*", "type.code as exam_type_code")
    .orderBy("exam.collected_at");
  const snapshots = await db("biomarker_snapshots").where({ patient_id: patient.id }).orderBy("calculated_at");
  const state = await db("patient_state").where({ patient_id: patient.id }).first();
  return { doctor, patient, documents, exams, snapshots, state };
}

async function sourceData() {
  try {
    return await databaseSourceData();
  } catch (databaseError) {
    try {
      const bundle = JSON.parse(await fs.readFile(sourceBundlePath, "utf8"));
      if (!bundle?.patient || !Array.isArray(bundle.documents)) throw new Error("Pacote sintético inválido.");
      const images = bundle.documents.filter((document) => document.document_type === "imagem");
      if (bundle.documents.length < 6 || images.length < 2) throw new Error("Pacote sintético incompleto.");
      return {
        doctor: { email: "fixture-sintetico@onconexo.invalid" },
        patient: bundle.patient,
        documents: bundle.documents,
        exams: bundle.exams || [],
        snapshots: bundle.snapshots || [],
        state: bundle.state || null,
        sourceMode: "synthetic_bundle"
      };
    } catch (bundleError) {
      throw new Error(`${databaseError.message} Pacote alternativo indisponível: ${bundleError.message}`);
    }
  }
}

function withoutKeys(value, keys) {
  return Object.fromEntries(Object.entries(value).filter(([key]) => !keys.includes(key)));
}

function sanitizedBundle(source) {
  const documentIdMap = new Map(source.documents.map((document, index) => [document.id, `fixture-document-${index + 1}`]));
  const examIdMap = new Map(source.exams.map((exam, index) => [exam.id, `fixture-exam-${index + 1}`]));
  const targetName = "Paciente Fonte Sintético";
  const documents = source.documents.map((document) => {
    const clean = withoutKeys(document, ["patient_id", "doctor_id", "created_at", "updated_at"]);
    return {
      ...replaceSyntheticIdentity(clean, targetName),
      id: documentIdMap.get(document.id),
      file_name: replaceSyntheticIdentity(document.file_name, targetName),
      content_base64: cloneContentBase64(document, targetName),
      structured_data: replaceSyntheticIdentity(parsedJson(document.structured_data), targetName),
      extracted_biomarkers: replaceSyntheticIdentity(parsedJson(document.extracted_biomarkers, []), targetName),
      critical_findings: replaceSyntheticIdentity(parsedJson(document.critical_findings, []), targetName),
      value_traceability: {
        synthetic_fixture: true,
        source_document_key: documentIdMap.get(document.id)
      }
    };
  });
  const exams = source.exams.map((exam) => {
    const values = replaceSyntheticIdentity(parsedJson(exam.values), targetName);
    const review = parsedJson(values.__clinical_review);
    return {
      ...withoutKeys(exam, ["patient_id", "created_at", "updated_at"]),
      id: examIdMap.get(exam.id),
      values: {
        ...values,
        __clinical_review: {
          ...review,
          source_document_id: documentIdMap.get(review.source_document_id) || null,
          synthetic: true
        }
      }
    };
  });
  const snapshots = source.snapshots.map((snapshot, index) => ({
    ...withoutKeys(snapshot, ["patient_id", "created_at", "updated_at"]),
    id: `fixture-snapshot-${index + 1}`,
    exam_id: examIdMap.get(snapshot.exam_id) || null,
    ekf_state: { ...parsedJson(snapshot.ekf_state), synthetic: true }
  }));
  const state = source.state
    ? withoutKeys(source.state, ["patient_id", "created_at", "updated_at"])
    : null;
  return {
    fixture_version: 1,
    classification: "Dados exclusivamente sintéticos e impróprios para uso clínico",
    patient: {
      name: targetName,
      birth_date: source.patient.birth_date,
      sex: source.patient.sex,
      tumor_type: source.patient.tumor_type,
      treatment_line: source.patient.treatment_line,
      ecog: source.patient.ecog,
      demographics: syntheticDemographics(source.patient, 0)
    },
    documents,
    exams,
    snapshots,
    state
  };
}

async function exportSourceBundle(outputPath) {
  const source = await databaseSourceData();
  const bundle = sanitizedBundle(source);
  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, `${JSON.stringify(bundle, null, 2)}\n`, "utf8");
  process.stdout.write(`${JSON.stringify({ ok: true, output: outputPath, documents: bundle.documents.length, exams: bundle.exams.length }, null, 2)}\n`);
}

async function ensureDoctor(trx, accountNumber, passwordHash) {
  const email = `medico${accountNumber}@gemeodigital.local`;
  const values = {
    name: `Médico Teste ${accountNumber}`,
    email,
    password_hash: passwordHash,
    role: "doctor",
    crm: `CRM-PE ${990000 + accountNumber}`,
    specialty: "Oncologia Clínica",
    institution: "Ambiente sintético OncoNexo",
    is_active: true,
    updated_at: trx.fn.now()
  };
  const existing = await trx("users").whereRaw("lower(email) = lower(?)", [email]).first();
  if (existing) {
    const [doctor] = await trx("users").where({ id: existing.id }).update(values).returning("*");
    return doctor;
  }
  const [doctor] = await trx("users").insert(values).returning("*");
  return doctor;
}

async function ensurePatient(trx, source, doctor, accountNumber) {
  const name = `Paciente Teste ${accountNumber}`;
  const existing = await trx("patients").where({ doctor_id: doctor.id, name }).first();
  if (existing) {
    const demographics = parsedJson(existing.demographics);
    if (demographics.synthetic !== true) throw new Error(`O paciente existente ${name} não está marcado como sintético.`);
    return existing;
  }
  const [patient] = await trx("patients").insert({
    doctor_id: doctor.id,
    name,
    birth_date: source.patient.birth_date,
    sex: source.patient.sex,
    tumor_type: source.patient.tumor_type,
    treatment_line: source.patient.treatment_line,
    ecog: source.patient.ecog,
    is_active: true,
    demographics: JSON.stringify(syntheticDemographics(source.patient, accountNumber))
  }).returning("*");

  if (source.state) {
    const { patient_id: _patientId, created_at: _createdAt, updated_at: _updatedAt, ...state } = source.state;
    const jsonColumns = ["state_vector", "p_matrix", "q_matrix", "r_matrix", "state_components"];
    const serializedState = { ...state };
    for (const column of jsonColumns) {
      if (serializedState[column] != null && typeof serializedState[column] !== "string") {
        serializedState[column] = JSON.stringify(serializedState[column]);
      }
    }
    await trx("patient_state").insert({ ...serializedState, patient_id: patient.id });
  }
  return patient;
}

async function cloneDocuments(trx, source, doctor, patient) {
  const documentMap = new Map();
  for (const document of source.documents) {
    const targetName = patient.name;
    const fileName = replaceSyntheticIdentity(document.file_name, targetName);
    const traceability = {
      ...replaceSyntheticIdentity(parsedJson(document.value_traceability), targetName),
      synthetic_copy: true,
      source_document_key: document.id,
      source_case: "Caso demonstrativo sintético de câncer de mama"
    };
    let target = await trx("patient_documents")
      .where({ patient_id: patient.id, doctor_id: doctor.id, file_name: fileName })
      .first();
    if (!target) {
      const {
        id: _id,
        patient_id: _patientId,
        doctor_id: _doctorId,
        created_at: _createdAt,
        updated_at: _updatedAt,
        ...copy
      } = document;
      [target] = await trx("patient_documents").insert({
        ...copy,
        patient_id: patient.id,
        doctor_id: doctor.id,
        file_name: fileName,
        content_base64: cloneContentBase64(document, targetName),
        notes: `${replaceSyntheticIdentity(document.notes || "", targetName)}\nDocumento exclusivamente sintético para teste.`.trim(),
        extracted_text: replaceSyntheticIdentity(document.extracted_text, targetName),
        structured_data: JSON.stringify(replaceSyntheticIdentity(parsedJson(document.structured_data), targetName)),
        extracted_biomarkers: JSON.stringify(replaceSyntheticIdentity(parsedJson(document.extracted_biomarkers, []), targetName)),
        critical_findings: JSON.stringify(replaceSyntheticIdentity(parsedJson(document.critical_findings, []), targetName)),
        clinical_summary: replaceSyntheticIdentity(document.clinical_summary, targetName),
        value_traceability: JSON.stringify(traceability)
      }).returning("*");
    }
    documentMap.set(document.id, target);
  }
  return documentMap;
}

async function cloneExams(trx, source, patient, documentMap) {
  const examMap = new Map();
  for (const exam of source.exams) {
    const sourceValues = replaceSyntheticIdentity(parsedJson(exam.values), patient.name);
    const review = parsedJson(sourceValues.__clinical_review);
    const mappedDocument = documentMap.get(review.source_document_id);
    const values = {
      ...sourceValues,
      __pilot_source_exam_id: exam.id,
      __clinical_review: {
        ...review,
        source_document_id: mappedDocument?.id || review.source_document_id,
        source_document: mappedDocument?.file_name || replaceSyntheticIdentity(review.source_document, patient.name),
        synthetic: true
      }
    };
    let target = await trx("exams")
      .where({ patient_id: patient.id })
      .whereRaw("values->>'__pilot_source_exam_id' = ?", [exam.id])
      .first();
    if (!target) {
      const {
        id: _id,
        patient_id: _patientId,
        exam_type_code: examTypeCode,
        created_at: _createdAt,
        updated_at: _updatedAt,
        ...copy
      } = exam;
      const examType = examTypeCode ? await trx("exam_types").where({ code: examTypeCode }).first() : null;
      if (examTypeCode && !examType) throw new Error(`Tipo de exame não encontrado no destino: ${examTypeCode}`);
      [target] = await trx("exams").insert({
        ...copy,
        patient_id: patient.id,
        exam_type_id: examType?.id || copy.exam_type_id,
        values: JSON.stringify(values)
      }).returning("*");
    }
    examMap.set(exam.id, target);
  }
  return examMap;
}

async function cloneSnapshots(trx, source, patient, examMap) {
  for (const snapshot of source.snapshots) {
    const marker = snapshot.id;
    const existing = await trx("biomarker_snapshots")
      .where({ patient_id: patient.id })
      .whereRaw("ekf_state->>'__pilot_source_snapshot_id' = ?", [marker])
      .first();
    if (existing) continue;
    const {
      id: _id,
      patient_id: _patientId,
      exam_id: _examId,
      created_at: _createdAt,
      updated_at: _updatedAt,
      ...copy
    } = snapshot;
    await trx("biomarker_snapshots").insert({
      ...copy,
      patient_id: patient.id,
      exam_id: snapshot.exam_id ? examMap.get(snapshot.exam_id)?.id || null : null,
      ekf_state: JSON.stringify({
        ...parsedJson(snapshot.ekf_state),
        __pilot_source_snapshot_id: marker,
        synthetic: true
      })
    });
  }
}

async function provisionAccount(source, accountNumber, passwordHash) {
  return db.transaction(async (trx) => {
    const doctor = await ensureDoctor(trx, accountNumber, passwordHash);
    const patient = await ensurePatient(trx, source, doctor, accountNumber);
    await trx("patient_documents")
      .where({ patient_id: patient.id, doctor_id: doctor.id })
      .where((query) => query
        .whereRaw("lower(file_name) like ?", ["%paciente_fonte_sintetico%"])
        .orWhereRaw("lower(file_name) like ?", ["%paciente_fonte_sintético%"]))
      .del();
    const documentMap = await cloneDocuments(trx, source, doctor, patient);
    const examMap = await cloneExams(trx, source, patient, documentMap);
    await cloneSnapshots(trx, source, patient, examMap);

    const [{ documents }] = await trx("patient_documents").where({ patient_id: patient.id }).count("id as documents");
    const [{ images }] = await trx("patient_documents").where({ patient_id: patient.id, document_type: "imagem" }).count("id as images");
    const [{ exams }] = await trx("exams").where({ patient_id: patient.id }).count("id as exams");
    return { email: doctor.email, patient: patient.name, tumor: patient.tumor_type, documents: Number(documents), images: Number(images), exams: Number(exams) };
  });
}

async function main() {
  if (process.env.PILOT_EXPORT_SOURCE_BUNDLE) {
    await exportSourceBundle(path.resolve(process.env.PILOT_EXPORT_SOURCE_BUNDLE));
    return;
  }
  assertConfiguration();
  const source = await sourceData();
  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  const accounts = [];
  for (let accountNumber = 1; accountNumber <= ACCOUNT_COUNT; accountNumber += 1) {
    accounts.push(await provisionAccount(source, accountNumber, passwordHash));
  }
  process.stdout.write(`${JSON.stringify({
    ok: true,
    source: {
      mode: source.sourceMode || "database",
      patient: source.sourceMode ? "Caso sintético empacotado" : SOURCE_PATIENT_NAME,
      documents: source.documents.length
    },
    accounts
  }, null, 2)}\n`);
}

main()
  .catch((error) => {
    process.stderr.write(`${error.stack || error.message}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.destroy();
  });
