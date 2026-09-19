import { API_BASE_URL, requestJson } from './authApi';
import type { Paciente, StatusPaciente, TratamentoAnterior } from '../types/paciente';
import type { MetricaClinica } from '../types/paciente';
import type {
  CoordenacaoAssistencial,
  EquipeAssistencial,
  EventoAuditoriaEquipe,
  MembroEquipe,
  NivelAcessoEquipe,
  PapelAssistencial,
  PassagemCuidado,
  PendenciaEquipe,
  PrioridadeOperacional,
  Profissional,
  StatusProfissional,
  TipoProfissional,
} from '../types/profissional';
import { getAccessToken, getRefreshToken, limparSessao, setAuthTokens } from './session';
import type { CancerProfile, SimulationSummary, SimulationTreatment } from '../types/simulacao';
import type { Relatorio } from '../types/relatorio';

type BackendPatient = {
  id: string;
  name: string;
  birth_date?: string | null;
  sex?: string | null;
  tumor_type: string;
  treatment_line?: string | null;
  ecog: number;
  is_active: boolean;
  demographics?: Record<string, unknown> | string;
  clinical_status?: StatusPaciente | null;
  risk_score?: number | string | null;
  clinical_summary?: string | null;
  latest_alert_level?: number | string | null;
  created_at?: string;
};

export type DocumentoPacienteApi = {
  id: string;
  patient_id: string;
  file_name: string;
  document_type: 'imagem' | 'laboratorio' | 'laudo' | 'outro';
  mime_type: string;
  size_bytes: number;
  content_base64?: string;
  processing_status?: 'pending' | 'processing' | 'processed' | 'error';
  extracted_text?: string | null;
  structured_data?: Record<string, unknown> | null;
  extracted_biomarkers?: Array<Record<string, unknown>> | null;
  critical_findings?: Array<Record<string, unknown>> | null;
  clinical_summary?: string | null;
  ocr_version?: string | null;
  review_status?: 'pending' | 'confirmed' | 'rejected' | null;
  reviewed_at?: string | null;
  value_traceability?: Record<string, unknown> | null;
  processed_at?: string | null;
  uploaded_at: string;
  notes?: string | null;
};

export type ExameApi = {
  id: string;
  patient_id: string;
  patient_name: string;
  collected_at: string;
  is_processed: boolean;
  exam_type_code: string;
  exam_type_name: string;
};

export type ConsultaApi = {
  id: string;
  owner_doctor_id: string;
  patient_id: string;
  patient_name: string;
  patient_diagnosis?: string | null;
  professional: string;
  specialty: string;
  scheduled_at: string;
  status: 'agendada' | 'realizada' | 'cancelada';
  notes?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type AlertaApi = {
  id: string;
  patient_id: string;
  level: number;
  trigger_type: string;
  trigger_data?: Record<string, unknown> | string;
  clinical_context: string;
  is_read: boolean;
  is_resolved: boolean;
  created_at: string;
};

export type SintomaPacienteApi = {
  id: string;
  patient_id: string;
  doctor_id: string;
  symptom_name: string;
  intensity: number;
  observation?: string | null;
  recorded_at: string;
  source?: string | null;
  created_at?: string;
  updated_at?: string;
};

export type TimelineEventType =
  | 'EXAM'
  | 'EXAM_UPLOAD'
  | 'SYMPTOM'
  | 'ALERT'
  | 'APPOINTMENT'
  | 'MEDICAL_CONDUCT'
  | 'RISK_UPDATE'
  | 'NOTE';

export type TimelineSeverity = 'NONE' | 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';

export type TimelineSource = 'SYSTEM' | 'PROFESSIONAL' | 'PATIENT' | 'IMPORTED';

export type TimelineEventApi = {
  id: string;
  patient_id: string;
  event_type: TimelineEventType;
  title: string;
  description: string;
  event_date: string;
  severity: TimelineSeverity;
  source: TimelineSource;
  related_entity_type?: string | null;
  related_entity_id?: string | null;
  metadata_json?: Record<string, unknown> | null;
  created_by_name?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type BiomarkerSnapshot = {
  id: string;
  patient_id: string;
  calculated_at: string;
  nlr?: string | number | null;
  delta_nlr?: string | number | null;
  nlr_alert_level?: number | null;
  ldh_rate?: string | number | null;
  iamt?: string | number | null;
  siri?: string | number | null;
  z_scores?: Record<string, unknown>;
  confluence_score?: string | number | null;
  p_failure_72h?: string | number | null;
  overall_alert_level?: number | null;
  learning_profile?: {
    training_count?: number;
    calibration_stage?: string;
    confidence?: number;
    ai_summary?: string | null;
    ai_model?: string | null;
    last_prediction?: {
      probability?: number;
      confidence?: number;
      factors?: Array<{ name: string; contribution: number }>;
      calculated_at?: string;
    };
  } | null;
};

export type SimulationTrajectoryApi = {
  id: string;
  patient_id: string;
  trajectory_data: Array<Record<string, number>>;
  n: number;
  horizon_days: number;
  step_hours: number;
  parameters_used: Record<string, unknown>;
  pseudoprogression_index?: number | string | null;
  pseudoprogression_classification?: string | null;
  pseudoprogression_confidence?: string | null;
  viable_tumor_volume?: number | string | null;
  inflammatory_volume?: number | string | null;
  observed_volume?: number | string | null;
  scientific_evidence?: Record<string, unknown> | null;
  parameter_provenance?: Record<string, unknown> | null;
  confidence_breakdown?: Record<string, unknown> | null;
  sensitivity_analysis?: Record<string, unknown> | null;
  uncertainty_propagation?: Record<string, unknown> | null;
  regulatory_metadata?: Record<string, unknown> | null;
  simulation_seed?: number | string | null;
  baseline_seed?: number | string | null;
  input_fingerprint?: string | null;
  engine_version?: string | null;
  sampled_parameters?: Record<string, unknown> | null;
  result_summary?: SimulationSummary | null;
  audit_result?: {
    status?: string;
    errors?: string[];
    warnings?: string[];
    checks?: Record<string, boolean>;
    resultChecksum?: string;
  } | null;
  audit_status?: 'passed' | 'failed' | 'legacy' | string;
  report_allowed?: boolean;
  result_checksum?: string | null;
  reused?: boolean;
  reproduced?: boolean;
  is_latest: boolean;
  created_at?: string;
  updated_at?: string;
};

export type DigitalTwinApi = {
  patient: Record<string, unknown>;
  clinicalProfile: {
    cancerGroup: CancerProfile;
    subtype?: string;
    label: string;
    markers: Record<string, {
      available: boolean;
      status: string;
      numeric?: number | null;
      valueText?: string;
      unit?: string;
      date?: string;
    }>;
  };
  parameters: Record<string, {
    label: string;
    value: number | string | null;
    unit: string;
    source: string | null;
    estimated: boolean;
    note?: string;
  }>;
  metrics: Record<string, unknown>;
  biomarkerEngine?: Record<string, unknown>;
  patientFeatures?: Record<string, unknown>;
  parameterProvenance?: Record<string, unknown>;
  confidence: {
    score: number;
    zone: string;
    calibrationStage: string;
    individualizedParameters: string[];
    estimatedParameters: string[];
    realDataSources: { documents: number; exams: number };
    DataQuality?: { score: number; zone: string; explanation: string };
    ClinicalConfidence?: { score: number; zone: string; explanation: string };
    MathematicalConfidence?: { score: number; zone: string; explanation: string };
    SimulationConfidence?: { score: number; zone: string; explanation: string };
    ModelCompleteness?: { score: number; zone: string; explanation: string };
    OverallConfidence?: { score: number; zone: string; explanation: string };
  };
  pseudoprogression?: {
    ppi: number;
    classification: string;
    confidence: string;
    immunotherapyActive?: boolean;
    projected?: {
      viableTumorVolume?: number | null;
      inflammatoryVolume?: number | null;
      observedVolume?: number | null;
      baselineObservedVolume?: number | null;
    };
    deltas?: {
      viableTumorPercent?: number | null;
      inflammatoryPercent?: number | null;
      observedPercent?: number | null;
      ctDnaPercent?: number | null;
    };
    justification?: string;
  } | null;
  scientificEvidence?: Record<string, unknown>;
  regulatoryMetadata?: Record<string, unknown>;
  visualModel?: {
    source: string;
    primaryOrgan: {
      id: string;
      label: string;
      system?: string;
      intensity: number | null;
      projectedIntensity90d?: number | null;
      volumeCm3?: number | null;
      viableVolumeCm3?: number | null;
      inflammatoryVolumeCm3?: number | null;
      volumeSource?: string | Record<string, unknown> | null;
      volumeEstimated?: boolean;
      volumeNote?: string;
      growthRateR?: number | null;
      growthRateSource?: string | null;
      growthRateEstimated?: boolean;
      iamt?: number | null;
      iamtSource?: string | null;
    };
    surveillanceOrgans: Array<{
      id: string;
      label: string;
      system?: string;
      intensity: number | null;
      severity?: 'LOW' | 'MODERATE' | 'HIGH' | string;
      basis?: Array<{
        label: string;
        value: number | string | null;
        unit?: string;
        source?: string | Record<string, unknown> | null;
        status?: string;
      }>;
      threshold?: string;
    }>;
    individuality?: {
      patientId: string;
      cancerGroup?: string;
      subtype?: string;
      individualizedParameters?: string[];
      estimatedParameters?: string[];
    };
  };
  model: Record<string, unknown>;
  evidenceSummary: Record<string, unknown>;
  activeAlerts: Array<Record<string, unknown>>;
  treatmentProjection: Record<string, unknown>;
  latestSimulation?: SimulationTrajectoryApi | null;
  generated_at: string;
};

export type SimulationTreatmentsApi = {
  clinicalProfile: DigitalTwinApi['clinicalProfile'];
  confidence: DigitalTwinApi['confidence'];
  catalog?: {
    version: string;
    total: number;
    curated: number;
    custom: number;
    eligible: number;
    blocked: number;
    statement: string;
  };
  treatments: SimulationTreatment[];
};

export type CustomSimulationTreatmentInput = {
  name: string;
  scope: 'patient' | 'professional';
  cancerGroup: Exclude<CancerProfile, 'cpnpc'>;
  category: 'immunotherapy' | 'chemotherapy' | 'targeted' | 'hormone' | 'support' | 'procedure';
  indication: string;
  mechanism: string;
  lineOfTherapy?: string;
  treatmentIntent?: string;
  agentNames: string[];
  doseSchedule?: Record<string, unknown>;
  biomarkerLabels?: string[];
  monitoring?: string[];
  organsRisk?: string[];
  baseTreatmentCode?: string;
  evidenceTitle?: string;
  evidenceUrl?: string;
  evidenceLevel?: 'LEVEL_A' | 'LEVEL_B' | 'LEVEL_C' | 'LEVEL_D';
  regulatoryStatus?: 'anvisa_verified' | 'institutional' | 'not_verified';
  offLabel?: boolean;
  experimental?: boolean;
  notes?: string;
  acknowledged: true;
};

type BackendClinicalReport = {
  id: string;
  patient_id?: string | null;
  patient_name?: string | null;
  simulation_id?: string | null;
  title: string;
  period: string;
  status: 'rascunho' | 'finalizado';
  origin: 'manual' | 'simulacao';
  model_version?: string | null;
  result_checksum?: string | null;
  medical_review_status?: 'pendente' | 'revisado' | 'rejeitado';
  author_name?: string | null;
  generated_at?: string;
  updated_at?: string;
};

export type ClinicalReportInput = {
  patient_id?: string | null;
  simulation_id?: string | null;
  title: string;
  period?: string;
  status: 'rascunho' | 'finalizado';
  origin: 'manual' | 'simulacao';
  model_version?: string | null;
  result_checksum?: string | null;
  document_checksum?: string | null;
  audit_snapshot?: Record<string, unknown>;
  generated_at?: string;
};

type CreatePatientInput = {
  name: string;
  birth_date?: string;
  sex?: string;
  tumor_type: string;
  treatment_line?: string;
  ecog: number;
  demographics?: Record<string, unknown>;
};

type UploadDocumentInput = {
  patientId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  contentBase64: string;
  documentType: 'imagem' | 'laboratorio' | 'laudo' | 'outro';
  notes?: string;
  processingStatus?: 'pending' | 'processing' | 'processed' | 'error';
  extractedText?: string;
  structuredData?: Record<string, unknown>;
  extractedBiomarkers?: Array<Record<string, unknown>>;
  criticalFindings?: Array<Record<string, unknown>>;
  clinicalSummary?: string;
  ocrVersion?: string;
};

type ApiReadCacheEntry = {
  expiresAt: number;
  promise: Promise<unknown>;
};

const API_READ_CACHE_TTL_MS = 15_000;
const apiReadCache = new Map<string, ApiReadCacheEntry>();
let refreshPromise: Promise<boolean> | null = null;

function authHeaders(): Record<string, string> {
  const token = getAccessToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function apiRequest<T>(path: string, init: RequestInit = {}) {
  const withAuth = () => requestJson<T>(path, {
    ...init,
    headers: {
      ...authHeaders(),
      ...(init.headers as Record<string, string> | undefined)
    }
  });

  try {
    return await withAuth();
  } catch (error) {
    const status = (error as { status?: number }).status;
    if (status !== 401 || !(await refreshAccessToken())) throw error;
    return withAuth();
  }
}

async function refreshAccessToken() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    handleInvalidSession();
    return false;
  }

  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE_URL}/api/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken })
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => null);
        if (!response.ok || !payload?.data?.tokens) return false;
        setAuthTokens(payload.data.tokens);
        invalidateApiReadCache();
        return true;
      })
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }

  const ok = await refreshPromise;
  if (!ok) handleInvalidSession();
  return ok;
}

function handleInvalidSession() {
  limparSessao();
  invalidateApiReadCache();
  if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
    window.location.assign('/login');
  }
}

function cachedApiRequest<T>(path: string, ttlMs = API_READ_CACHE_TTL_MS): Promise<T> {
  const key = `${getAccessToken() || 'anon'}::${path}`;
  const cached = apiReadCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.promise as Promise<T>;

  const promise = apiRequest<T>(path).catch((error) => {
    if (apiReadCache.get(key)?.promise === promise) apiReadCache.delete(key);
    throw error;
  });

  apiReadCache.set(key, { expiresAt: Date.now() + ttlMs, promise });
  return promise;
}

function invalidateApiReadCache() {
  apiReadCache.clear();
}

function parseDemographics(value: BackendPatient['demographics']): Record<string, unknown> {
  if (!value) return {};
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return value;
}

function calcularIdade(birthDate?: string | null) {
  if (!birthDate) return 0;
  const nascimento = new Date(birthDate);
  if (Number.isNaN(nascimento.getTime())) return 0;
  const hoje = new Date();
  let idade = hoje.getFullYear() - nascimento.getFullYear();
  const mes = hoje.getMonth() - nascimento.getMonth();
  if (mes < 0 || (mes === 0 && hoje.getDate() < nascimento.getDate())) idade -= 1;
  return Math.max(idade, 0);
}

function parseTratamentosAnteriores(demographics: Record<string, unknown>): TratamentoAnterior[] {
  if (!Array.isArray(demographics.previous_treatments)) return [];
  return demographics.previous_treatments
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object' && !Array.isArray(item))
    .map((item, indice) => ({
      linha: Number(item.line_number || indice + 1),
      protocolo: String(item.regimen || ''),
      dataInicio: item.started_at ? String(item.started_at) : undefined,
      dataFim: item.ended_at ? String(item.ended_at) : undefined,
      ciclos: Number(item.cycles || 0) || undefined,
      melhorResposta: item.best_response ? String(item.best_response) : undefined,
      motivoEncerramento: String(item.discontinuation_reason || ''),
      toxicidadeRelevante: item.relevant_toxicity ? String(item.relevant_toxicity) : undefined,
    }));
}

function statusFromPatient(patient: BackendPatient): StatusPaciente {
  if (
    patient.clinical_status === 'critico'
    || patient.clinical_status === 'risco-biologico'
    || patient.clinical_status === 'monitoramento'
    || patient.clinical_status === 'atencao'
    || patient.clinical_status === 'estavel'
  ) {
    return patient.clinical_status;
  }
  if (!patient.is_active) return 'estavel';
  if (patient.ecog >= 3) return 'critico';
  if (patient.ecog >= 2) return 'monitoramento';
  return 'estavel';
}

export function mapPatient(patient: BackendPatient): Paciente {
  const demographics = parseDemographics(patient.demographics);
  const tratamentosAnteriores = parseTratamentosAnteriores(demographics);
  const diagnostico = patient.tumor_type || 'Diagnóstico não informado';
  const status = statusFromPatient(patient);
  const riskScore = Number(patient.risk_score);
  const scorePorStatus: Record<StatusPaciente, number> = {
    critico: 8,
    'risco-biologico': 7,
    monitoramento: 5,
    atencao: 5,
    estavel: 2,
  };
  const scoreRisco = Number.isFinite(riskScore) ? riskScore : scorePorStatus[status];

  return {
    id: patient.id,
    nome: patient.name,
    nomeCompleto: patient.name,
    idade: calcularIdade(patient.birth_date) || Number(demographics.age || 0),
    cpf: String(demographics.cpf || ''),
    email: String(demographics.email || ''),
    diagnostico,
    estagio: String(demographics.stage || '-'),
    protocolo: patient.treatment_line || 'Linha não informada',
    sexo: String(patient.sex || demographics.sex || ''),
    subtipo: String(demographics.histology_subtype || demographics.subtype || ''),
    intencaoTerapeutica: String(demographics.treatment_intent || ''),
    modalidadePrincipal: String(demographics.treatment_modality || String(patient.treatment_line || '').split('/').slice(1).join('/').trim() || ''),
    linhaTratamento: String(demographics.treatment_line || String(patient.treatment_line || '').split('/')[0]?.trim() || ''),
    pesoKg: Number(demographics.weight_kg || demographics.peso_kg || 0) || undefined,
    alturaCm: Number(demographics.height_cm || demographics.altura_cm || 0) || undefined,
    bsa: Number(demographics.bsa || 0) || undefined,
    dataDiagnostico: String(demographics.diagnosis_date || ''),
    dataAdmissao: String(demographics.admission_date || ''),
    historicoLinhasAnteriores: String(demographics.previous_lines_history || ''),
    motivoTrocaLinha: String(demographics.previous_line_change_reason || ''),
    recebeuTratamentoSistemicoAnterior: demographics.had_prior_systemic_treatment === true
      || String(demographics.had_prior_systemic_treatment || '').toLowerCase() === 'true'
      || tratamentosAnteriores.length > 0,
    tratamentosAnteriores,
    tempoRecidivaAdjuvanciaMeses: Number(demographics.adjuvant_recurrence_months || 0) || undefined,
    biomarcadoresSelecionados: Array.isArray(demographics.biomarkers_selected)
      ? demographics.biomarkers_selected.map(String)
      : String(demographics.biomarkers || '').split(',').map((item) => item.trim()).filter(Boolean),
    cancerTypeId: String(demographics.cancer_type_id || ''),
    ultimaConsulta: patient.created_at ? new Date(patient.created_at).toLocaleDateString('pt-BR') : '-',
    ultimoCiclo: patient.treatment_line || '-',
    scoreRisco,
    status,
    tumor: status === 'critico' ? 'progressao' : status === 'estavel' ? 'estavel' : 'em-risco',
    pdL1: String(demographics.pdL1 || demographics.biomarkers || 'Não informado'),
    ecog: patient.ecog,
    resumo: patient.clinical_summary || (status === 'estavel' ? 'Paciente sem alerta crítico cadastrado.' : 'Paciente requer acompanhamento próximo.'),
    metricas: [],
    historico: [],
    sintomas: [],
    documentos: [],
  };
}

export async function listPatients() {
  const payload = await cachedApiRequest<{ data: BackendPatient[] }>('/api/patients?limit=100');
  return payload.data.map(mapPatient);
}

export async function getPatient(id: string) {
  const payload = await cachedApiRequest<{ data: BackendPatient }>(`/api/patients/${id}`);
  return mapPatient(payload.data);
}

export async function createPatient(input: CreatePatientInput) {
  const payload = await apiRequest<{ data: BackendPatient }>('/api/patients', {
    method: 'POST',
    body: JSON.stringify(input)
  });
  invalidateApiReadCache();
  return mapPatient(payload.data);
}

export async function listAllExams() {
  const payload = await cachedApiRequest<{ data: ExameApi[] }>('/api/exams');
  return payload.data;
}

export async function listAppointments() {
  const payload = await cachedApiRequest<{ data: ConsultaApi[] }>('/api/appointments');
  return payload.data;
}

export async function createAppointment(input: {
  patient_id: string;
  professional: string;
  specialty: string;
  scheduled_at: string;
  notes?: string;
}) {
  const payload = await apiRequest<{ data: ConsultaApi }>('/api/appointments', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  invalidateApiReadCache();
  return payload.data;
}

export async function listAlerts() {
  const payload = await cachedApiRequest<{ data: AlertaApi[] }>('/api/alerts');
  return payload.data;
}

export async function getLatestBiomarkers(patientId: string) {
  const payload = await cachedApiRequest<{ data: BiomarkerSnapshot | null }>(`/api/patients/${patientId}/biomarkers/latest`);
  return payload.data;
}

export async function getPatientDigitalTwin(patientId: string) {
  const payload = await cachedApiRequest<{ data: DigitalTwinApi }>(`/api/patients/${patientId}/simulation/digital-twin`, 5_000);
  return payload.data;
}

export async function listPatientSimulationTreatments(patientId: string) {
  const payload = await cachedApiRequest<{ data: SimulationTreatmentsApi }>(`/api/patients/${patientId}/simulation/treatments`, 5_000);
  return payload.data;
}

function mapClinicalReport(report: BackendClinicalReport): Relatorio {
  const updated = report.updated_at || report.generated_at || new Date().toISOString();
  return {
    id: report.id,
    titulo: report.title,
    pacienteId: report.patient_id || undefined,
    paciente: report.patient_name || undefined,
    periodo: report.period,
    autor: report.author_name || 'Profissional responsável',
    status: report.status,
    origem: report.origin,
    simulationId: report.simulation_id || undefined,
    checksum: report.result_checksum || undefined,
    modelVersion: report.model_version || undefined,
    generatedAt: report.generated_at,
    reviewStatus: report.medical_review_status || 'pendente',
    atualizadoEm: new Date(updated).toLocaleString('pt-BR'),
  };
}

export async function listClinicalReports() {
  const payload = await apiRequest<{ data: BackendClinicalReport[] }>('/api/reports');
  return payload.data.map(mapClinicalReport);
}

export async function saveClinicalReport(input: ClinicalReportInput) {
  const payload = await apiRequest<{ data: BackendClinicalReport }>('/api/reports', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  invalidateApiReadCache();
  return mapClinicalReport(payload.data);
}

export async function reviewClinicalReport(reportId: string, input: {
  decision: 'revisado' | 'rejeitado';
  checklist: Record<string, boolean>;
  comments?: string;
}) {
  const payload = await apiRequest<{ data: BackendClinicalReport }>(`/api/reports/${reportId}/review`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  invalidateApiReadCache();
  return mapClinicalReport(payload.data);
}

export async function createCustomSimulationTreatment(patientId: string, input: CustomSimulationTreatmentInput) {
  const payload = await apiRequest<{ data: SimulationTreatment }>(`/api/patients/${patientId}/simulation/custom-treatments`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  invalidateApiReadCache();
  return payload.data;
}

export async function archiveCustomSimulationTreatment(patientId: string, protocolId: string) {
  const payload = await apiRequest<{ data: { id: string; code: string; status: string } }>(
    `/api/patients/${patientId}/simulation/custom-treatments/${protocolId}`,
    { method: 'DELETE' },
  );
  invalidateApiReadCache();
  return payload.data;
}

export async function listPatientSimulationHistory(patientId: string) {
  const payload = await cachedApiRequest<{ data: SimulationTrajectoryApi[] }>(`/api/patients/${patientId}/simulation/history`, 5_000);
  return payload.data;
}

export async function runPatientSimulation(patientId: string, input: {
  treatmentCodes?: string[];
  n?: number;
  horizonDays?: number;
  stepHours?: number;
} = {}) {
  const payload = await apiRequest<{ data: SimulationTrajectoryApi }>(`/api/patients/${patientId}/simulation/run`, {
    method: 'POST',
    body: JSON.stringify({
      treatment_codes: input.treatmentCodes,
      n: input.n,
      horizonDays: input.horizonDays,
      stepHours: input.stepHours,
    }),
  });
  invalidateApiReadCache();
  return payload.data;
}

export async function reproducePatientSimulation(patientId: string, simulationId: string) {
  const payload = await apiRequest<{ data: SimulationTrajectoryApi }>(
    `/api/patients/${patientId}/simulation/${simulationId}/reproduce`,
    { method: 'POST', body: '{}' },
  );
  invalidateApiReadCache();
  return payload.data;
}

export async function createClinicalExam(patientId: string, values: Record<string, number | string | null | undefined>) {
  const payload = await apiRequest<{ data: { id: string } }>(`/api/patients/${patientId}/exams`, {
    method: 'POST',
    body: JSON.stringify({
      exam_type_code: 'hemograma',
      values: Object.fromEntries(Object.entries(values).filter(([, value]) => value !== '' && value !== null && value !== undefined))
    })
  });
  invalidateApiReadCache();
  return payload.data;
}

function numberOrNull(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function metricStatus(value: number | null, warning: number, critical: number, direction: 'high' | 'low' = 'high'): StatusPaciente {
  if (value === null) return 'estavel';
  if (direction === 'high') {
    if (value >= critical) return 'critico';
    if (value >= warning) return 'atencao';
    return 'estavel';
  }
  if (value <= critical) return 'critico';
  if (value <= warning) return 'atencao';
  return 'estavel';
}

export function biomarkerMetrics(snapshot: BiomarkerSnapshot | null): MetricaClinica[] {
  if (!snapshot) return [];
  const nlr = numberOrNull(snapshot.nlr);
  const delta = numberOrNull(snapshot.delta_nlr);
  const iamt = numberOrNull(snapshot.iamt);
  const siri = numberOrNull(snapshot.siri);
  const pFailure = numberOrNull(snapshot.p_failure_72h);

  return [
    { nome: 'NLR', valor: nlr?.toFixed(2) ?? '-', referencia: '< 3.0', tendencia: (delta ?? 0) > 0 ? 'subindo' : 'estavel', status: metricStatus(nlr, 3, 5) },
    { nome: 'Delta NLR', valor: delta?.toFixed(1) ?? '-', unidade: '%', referencia: '< +15%', tendencia: (delta ?? 0) > 0 ? 'subindo' : 'descendo', status: metricStatus(Math.abs(delta ?? 0), 15, 35) },
    { nome: 'IAMT', valor: iamt?.toFixed(2) ?? '-', referencia: '< 1.2', tendencia: 'estavel', status: metricStatus(iamt, 1.2, 1.8) },
    { nome: 'SIRI', valor: siri?.toFixed(2) ?? '-', referencia: 'maior e melhor', tendencia: 'estavel', status: metricStatus(siri, 0.25, 0.1, 'low') },
    { nome: 'P falência 72h', valor: pFailure !== null ? (pFailure * 100).toFixed(1) : '-', unidade: '%', referencia: '< 35%', tendencia: 'estavel', status: metricStatus(pFailure, 0.2, 0.35) },
  ];
}

export async function listPatientDocuments(patientId: string) {
  const payload = await cachedApiRequest<{ data: DocumentoPacienteApi[] }>(`/api/patients/${patientId}/documents`);
  return payload.data;
}

export async function deletePatientDocument(patientId: string, documentId: string) {
  const payload = await apiRequest<{ data: { id: string; deleted: boolean } }>(`/api/patients/${patientId}/documents/${documentId}`, {
    method: 'DELETE',
  });
  invalidateApiReadCache();
  return payload.data;
}

export async function listPatientSymptoms(patientId: string) {
  const payload = await cachedApiRequest<{ data: SintomaPacienteApi[] }>(`/api/patients/${patientId}/symptoms`);
  return payload.data;
}

export async function createPatientSymptom(patientId: string, input: {
  symptomName: string;
  intensity: number;
  observation?: string;
  recordedAt?: string;
}) {
  const payload = await apiRequest<{ data: SintomaPacienteApi }>(`/api/patients/${patientId}/symptoms`, {
    method: 'POST',
    body: JSON.stringify({
      symptom_name: input.symptomName,
      intensity: input.intensity,
      observation: input.observation,
      recorded_at: input.recordedAt,
      source: 'painel_paciente',
    }),
  });
  invalidateApiReadCache();
  return payload.data;
}

export async function listPatientTimeline(patientId: string, filters: {
  eventType?: TimelineEventType;
  severity?: TimelineSeverity;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
} = {}) {
  const params = new URLSearchParams();
  if (filters.eventType) params.set('eventType', filters.eventType);
  if (filters.severity) params.set('severity', filters.severity);
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.set('dateTo', filters.dateTo);
  if (filters.page) params.set('page', String(filters.page));
  if (filters.limit) params.set('limit', String(filters.limit));
  const query = params.toString();
  const payload = await cachedApiRequest<{ data: TimelineEventApi[] }>(`/api/patients/${patientId}/timeline${query ? `?${query}` : ''}`);
  return payload.data;
}

export async function createPatientTimelineEvent(patientId: string, input: {
  eventType: 'MEDICAL_CONDUCT' | 'NOTE';
  title: string;
  description: string;
  eventDate: string;
  severity?: TimelineSeverity;
}) {
  const payload = await apiRequest<{ data: TimelineEventApi }>(`/api/patients/${patientId}/timeline`, {
    method: 'POST',
    body: JSON.stringify({
      event_type: input.eventType,
      title: input.title,
      description: input.description,
      event_date: input.eventDate,
      severity: input.severity || 'NONE',
    }),
  });
  invalidateApiReadCache();
  return payload.data;
}

export type ClassificacaoExameMedicoApi = {
  ai?: { provider: string; model?: string; response_id?: string; generated_at?: string; usage?: Record<string, number>; status: string; message?: string };
  ehExameMedico: boolean;
  confianca: number;
  motivo: string;
  criteriosAtendidos: string[];
  agente: string;
  tipoExame?: string;
  categoria?: string;
  biomarcadores?: Array<{
    nome: string;
    valor: string;
    unidade?: string;
    referencia?: string;
    status?: 'ABAIXO' | 'ACIMA' | 'NORMAL' | 'IDENTIFICADO';
    critico?: boolean;
    criticidade?: string;
    referencia_min?: number;
    referencia_max?: number;
  }>;
  structuredData?: Record<string, unknown>;
};

export type AiStatus = {
  provider: string;
  model: string;
  configured: boolean;
  enabled: boolean;
  state: string;
  message: string;
  checkedAt: string | null;
  lastUsage?: { input_tokens: number; output_tokens: number; total_tokens: number } | null;
};

export async function getAiStatus(test = false): Promise<AiStatus> {
  const result = await apiRequest<{ data: AiStatus }>(test ? '/api/ai/test' : '/api/ai/status', test ? { method: 'POST' } : {});
  return result.data;
}

export async function classifyMedicalExam(input: {
  fileName: string;
  mimeType?: string;
  extensao?: string;
  extractedText?: string;
  dicom?: boolean;
  fonteTexto?: string;
  sinaisValidacao?: string[];
  biomarcadores?: Array<Record<string, unknown>>;
  structuredData?: Record<string, unknown>;
}) {
  const payload = await apiRequest<{ data: ClassificacaoExameMedicoApi }>('/api/documents/classify-medical-exam', {
    method: 'POST',
    body: JSON.stringify({
      file_name: input.fileName,
      mime_type: input.mimeType,
      extensao: input.extensao,
      extracted_text: input.extractedText,
      dicom: input.dicom,
      fonte_texto: input.fonteTexto,
      sinais_validacao: input.sinaisValidacao,
      biomarcadores: input.biomarcadores,
      structured_data: input.structuredData,
    }),
  });
  return payload.data;
}

export async function uploadPatientDocument(input: UploadDocumentInput) {
  const payload = await apiRequest<{ data: DocumentoPacienteApi }>(`/api/patients/${input.patientId}/documents`, {
    method: 'POST',
    body: JSON.stringify({
      file_name: input.fileName,
      mime_type: input.mimeType,
      size_bytes: input.sizeBytes,
      content_base64: input.contentBase64,
      document_type: input.documentType,
      notes: input.notes,
      processing_status: input.processingStatus,
      extracted_text: input.extractedText,
      structured_data: input.structuredData,
      extracted_biomarkers: input.extractedBiomarkers,
      critical_findings: input.criticalFindings,
      clinical_summary: input.clinicalSummary,
      ocr_version: input.ocrVersion
    })
  });
  invalidateApiReadCache();
  return payload.data;
}

export async function listProfessionals() {
  const payload = await cachedApiRequest<{ data: Profissional[] }>('/api/professionals');
  return payload.data;
}

export async function createProfessional(input: {
  name: string;
  email: string;
  crm?: string;
  specialty: string;
  institution?: string;
  professional_type: TipoProfissional;
  phone?: string;
  availability?: string;
  status?: StatusProfissional;
}) {
  const payload = await apiRequest<{ data: Profissional }>('/api/professionals', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  invalidateApiReadCache();
  return payload.data;
}

export async function updateProfessional(professionalId: string, input: Partial<{
  name: string;
  email: string;
  crm: string;
  specialty: string;
  institution: string;
  professional_type: TipoProfissional;
  phone: string;
  availability: string;
  status: StatusProfissional;
}>) {
  const payload = await apiRequest<{ data: Profissional }>(`/api/professionals/${professionalId}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  invalidateApiReadCache();
  return payload.data;
}

export async function listCareTeams() {
  const payload = await cachedApiRequest<{ data: EquipeAssistencial[] }>('/api/care-teams');
  return payload.data;
}

export async function listCareTeamAudit(patientId: string) {
  const payload = await apiRequest<{ data: EventoAuditoriaEquipe[] }>(`/api/patients/${patientId}/care-team/audit`);
  return payload.data;
}

export async function addCareTeamMember(patientId: string, input: {
  professional_id: string;
  care_role: PapelAssistencial;
  is_primary: boolean;
  receives_alerts: boolean;
  access_level: NivelAcessoEquipe;
  notes?: string;
}) {
  const payload = await apiRequest<{ data: MembroEquipe }>(`/api/patients/${patientId}/team-members`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  invalidateApiReadCache();
  return payload.data;
}

export async function updateCareTeamMember(patientId: string, memberId: string, input: Partial<{
  care_role: PapelAssistencial;
  is_primary: boolean;
  receives_alerts: boolean;
  access_level: NivelAcessoEquipe;
  notes: string;
}>) {
  const payload = await apiRequest<{ data: MembroEquipe }>(`/api/patients/${patientId}/team-members/${memberId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  invalidateApiReadCache();
  return payload.data;
}

export async function unlinkCareTeamMember(patientId: string, memberId: string, input: { reason: string; replacement_member_id?: string }) {
  const payload = await apiRequest<{ data: MembroEquipe }>(`/api/patients/${patientId}/team-members/${memberId}`, {
    method: 'DELETE',
    body: JSON.stringify(input),
  });
  invalidateApiReadCache();
  return payload.data;
}

export async function saveCareCoordination(patientId: string, input: Partial<CoordenacaoAssistencial>) {
  const payload = await apiRequest<{ data: CoordenacaoAssistencial }>(`/api/patients/${patientId}/care-coordination`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  invalidateApiReadCache();
  return payload.data;
}

export async function createCareHandoff(patientId: string, input: { note: string }) {
  const payload = await apiRequest<{ data: PassagemCuidado }>(`/api/patients/${patientId}/care-handoffs`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  invalidateApiReadCache();
  return payload.data;
}

export async function createCareTask(patientId: string, input: {
  title: string;
  description?: string;
  assigned_member_id?: string | null;
  due_at?: string | null;
  priority: PrioridadeOperacional;
}) {
  const payload = await apiRequest<{ data: PendenciaEquipe }>(`/api/patients/${patientId}/care-tasks`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  invalidateApiReadCache();
  return payload.data;
}

export async function updateCareTask(patientId: string, taskId: string, input: Partial<{
  title: string;
  description: string;
  assigned_member_id: string | null;
  due_at: string | null;
  priority: PrioridadeOperacional;
  status: 'aberta' | 'concluida' | 'cancelada';
}>) {
  const payload = await apiRequest<{ data: PendenciaEquipe }>(`/api/patients/${patientId}/care-tasks/${taskId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  invalidateApiReadCache();
  return payload.data;
}

export async function deleteCareTask(patientId: string, taskId: string) {
  const payload = await apiRequest<{ data: PendenciaEquipe }>(`/api/patients/${patientId}/care-tasks/${taskId}`, {
    method: 'DELETE',
  });
  invalidateApiReadCache();
  return payload.data;
}
