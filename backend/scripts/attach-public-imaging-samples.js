import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const CONFIRMATION = "ATTACH_PUBLIC_TCIA_IMAGES_TO_PILOT_ACCOUNTS";
const API_URL = String(process.env.PILOT_API_URL || "https://onconexo-piloto-0f77a3.azurewebsites.net")
  .replace(/\/$/, "");
const PASSWORD = process.env.PILOT_TEST_PASSWORD || "";
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const fixtureDir = path.join(scriptDir, "fixtures", "public-imaging");

function assertConfiguration() {
  if (process.env.PILOT_PUBLIC_IMAGES_CONFIRM !== CONFIRMATION) {
    throw new Error(`Defina PILOT_PUBLIC_IMAGES_CONFIRM=${CONFIRMATION} para anexar as imagens.`);
  }
  if (PASSWORD.length < 8) throw new Error("PILOT_TEST_PASSWORD deve possuir ao menos 8 caracteres.");
}

async function api(pathname, { token, method = "GET", body } = {}) {
  const response = await fetch(`${API_URL}${pathname}`, {
    method,
    headers: {
      Accept: "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload?.error?.message || payload?.message || `HTTP ${response.status}`;
    throw new Error(`${method} ${pathname}: ${message}`);
  }
  return payload;
}

async function loadAssets() {
  const manifest = JSON.parse(await fs.readFile(path.join(fixtureDir, "manifest.json"), "utf8"));
  const assets = [];
  for (const item of manifest.assets) {
    const bytes = await fs.readFile(path.join(fixtureDir, item.file));
    const actualHash = crypto.createHash("sha256").update(bytes).digest("hex").toUpperCase();
    if (actualHash !== item.sha256) throw new Error(`Hash inesperado para ${item.file}.`);
    assets.push({ ...item, bytes, dataset: manifest.dataset });
  }
  return assets;
}

function uploadPayload(asset) {
  const dataset = asset.dataset;
  const source = `${dataset.publisher} / ${dataset.name} / ${dataset.subject_id} / visita ${asset.visit}`;
  return {
    file_name: asset.display_name,
    document_type: "imagem",
    mime_type: "image/png",
    size_bytes: asset.bytes.length,
    content_base64: asset.bytes.toString("base64"),
    notes: [
      "Imagem médica real, pública e desidentificada para demonstração.",
      "Não pertence ao paciente sintético e não alimenta medidas tumorais automaticamente.",
      `Fonte: ${dataset.name} (${dataset.publisher}); DOI ${dataset.doi}; licença ${dataset.license}.`
    ].join(" "),
    processing_status: "processed",
    extracted_text: `Ressonância magnética de mama DCE. Visita ${asset.visit}. Imagem pública desidentificada para pesquisa. Fonte ${source}.`,
    structured_data: {
      tipo_exame: "Ressonância magnética de mama DCE",
      data_exame: asset.study_date,
      public_research_image: true,
      contributes_to_patient_model: false,
      provenance_schema_version: 2,
      provenance: {
        dataset: dataset.name,
        publisher: dataset.publisher,
        subject_id: dataset.subject_id,
        visit: asset.visit,
        doi: dataset.doi,
        collection_url: dataset.collection_url,
        license: dataset.license,
        license_url: dataset.license_url,
        deidentified: dataset.deidentified,
        series_instance_uid: asset.series_instance_uid,
        sop_instance_uid: asset.sop_instance_uid,
        sha256: asset.sha256
      },
      clinical_review: {
        confirmed: true,
        confirmed_at: new Date().toISOString(),
        confirmed_by_role: "dataset_curator",
        source: source,
        items: [
          {
            nome: "Origem da imagem",
            valorOriginal: source,
            valorConfirmado: source,
            unidade: null,
            origem: "TCIA",
            tipoValor: "proveniencia",
            trechoOriginal: `${dataset.name}; ${dataset.subject_id}; visita ${asset.visit}`
          }
        ]
      }
    },
    extracted_biomarkers: [],
    critical_findings: [],
    clinical_summary: "Amostra pública desidentificada para testar visualização e rastreabilidade; sem interpretação radiológica no OncoNexo.",
    ocr_version: "not-applicable-tcia-dicom-derived-png"
  };
}

async function attachForAccount(accountNumber, assets) {
  const email = `medico${accountNumber}@gemeodigital.local`;
  const login = await api("/api/auth/login", {
    method: "POST",
    body: { email, password: PASSWORD }
  });
  const token = login.data.tokens.accessToken;
  const patients = await api("/api/patients?limit=100", { token });
  const patient = patients.data.find((item) => item.name === `Paciente Teste ${accountNumber}`);
  if (!patient) throw new Error(`Paciente de teste não encontrado para ${email}.`);

  let documents = (await api(`/api/patients/${patient.id}/documents`, { token })).data;
  const attached = [];
  for (const asset of assets) {
    const existing = documents.find((document) => document.file_name === asset.display_name);
    const currentSchema = existing?.structured_data?.provenance_schema_version === 2
      && existing?.structured_data?.contributes_to_patient_model === false;
    if (existing && !currentSchema) {
      await api(`/api/patients/${patient.id}/documents/${existing.id}`, { token, method: "DELETE" });
      documents = documents.filter((document) => document.id !== existing.id);
    }
    if (!existing || !currentSchema) {
      await api(`/api/patients/${patient.id}/documents`, {
        token,
        method: "POST",
        body: uploadPayload(asset)
      });
      attached.push(asset.display_name);
    }
  }

  documents = (await api(`/api/patients/${patient.id}/documents`, { token })).data;
  const twin = await api(`/api/patients/${patient.id}/simulation/digital-twin`, { token });
  const publicImages = documents.filter((document) =>
    document.structured_data?.public_research_image === true
    || document.structured_data?.public_research_image === "true"
  );
  return {
    email,
    patient: patient.name,
    documents: documents.length,
    public_images: publicImages.length,
    attached,
    digital_twin_ready: Boolean(twin.data)
  };
}

async function main() {
  assertConfiguration();
  const assets = await loadAssets();
  const accounts = [];
  for (let accountNumber = 1; accountNumber <= 7; accountNumber += 1) {
    accounts.push(await attachForAccount(accountNumber, assets));
  }
  process.stdout.write(`${JSON.stringify({ ok: true, api: API_URL, dataset: assets[0].dataset.name, accounts }, null, 2)}\n`);
}

main().catch((error) => {
  process.stderr.write(`${error.stack || error.message}\n`);
  process.exitCode = 1;
});
