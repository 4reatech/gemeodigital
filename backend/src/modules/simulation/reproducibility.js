import { createHash } from "node:crypto";

export const SIMULATION_ENGINE_VERSION = "3.2.2-clinical-report-safety";

const VOLATILE_KEYS = new Set([
  "created_at",
  "updated_at",
  "generated_at",
  "timestamp",
  "processed_at",
  "uploaded_at"
]);

export function stableStringify(value) {
  return JSON.stringify(canonicalize(value));
}

export function simulationFingerprint({ patientId, twin, n, horizonDays, stepHours, parameterSigmas }) {
  const input = {
    engineVersion: SIMULATION_ENGINE_VERSION,
    patientId,
    patient: twin.patient,
    clinicalProfile: twin.clinicalProfile,
    parameters: twin.parameters,
    model: twin.model,
    metrics: twin.metrics,
    evidenceSummary: twin.evidenceSummary,
    treatments: (twin.treatmentProjection?.selected || []).map((item) => item.code).sort(),
    n,
    horizonDays,
    stepHours,
    parameterSigmas
  };
  return createHash("sha256").update(stableStringify(input)).digest("hex");
}

export function seedFromFingerprint(fingerprint, offset = 0) {
  const raw = Number.parseInt(fingerprint.slice(0, 12), 16);
  return ((raw + offset) % 2147483646) + 1;
}

export function checksum(value) {
  return createHash("sha256").update(stableStringify(value)).digest("hex");
}

function canonicalize(value) {
  if (value == null || typeof value !== "object") return normalizePrimitive(value);
  if (Array.isArray(value)) return value.map(canonicalize);
  return Object.fromEntries(Object.keys(value)
    .filter((key) => !VOLATILE_KEYS.has(key))
    .sort()
    .map((key) => [key, canonicalize(value[key])]));
}

function normalizePrimitive(value) {
  if (typeof value === "number" && !Number.isFinite(value)) return null;
  return value;
}
