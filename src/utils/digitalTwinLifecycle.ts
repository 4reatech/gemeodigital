import type { DigitalTwinApi, DocumentoPacienteApi, SimulationTrajectoryApi } from './api';

type UnknownRecord = Record<string, unknown>;

export type DigitalTwinConfidenceLevel = 'Alta' | 'Média' | 'Baixa';

export type DigitalTwinPerformanceRow = {
  id: string;
  data: string;
  exame: string;
  previsaoAnterior: string;
  observado: string;
  erroAbsoluto: string;
  erroPercentual: string;
  tendencia: string;
  status: string;
  origem: string;
};

export type DigitalTwinTimelineEvent = {
  id: string;
  tipo: 'Exame' | 'Sintoma' | 'Alerta' | 'Tratamento' | 'Simulação' | 'Recalibração';
  titulo: string;
  data: string;
  origem: string;
  registradoPor: string;
  impactoModelo: string;
};

export type DigitalTwinFactor = {
  id: string;
  fator: string;
  influencia: string;
  detalhe: string;
  origem: string;
  direcao: 'favoravel' | 'risco' | 'neutro';
};

export type DigitalTwinEvolution = {
  versaoModelo: string;
  dataCriacao: string;
  ultimaAtualizacao: string;
  examesUsados: number;
  simulacoes: number;
  parametrosIndividualizados: number;
  parametrosEstimados: number;
  status: string;
};

export type DigitalTwinLifecycle = {
  desempenho: DigitalTwinPerformanceRow[];
  confianca: {
    nivel: DigitalTwinConfidenceLevel;
    score: number | null;
    motivos: string[];
  };
  fatores: DigitalTwinFactor[];
  evolucao: DigitalTwinEvolution;
  timeline: DigitalTwinTimelineEvent[];
};

function asRecord(value: unknown): UnknownRecord {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as UnknownRecord : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string') return null;
  const normalized = value
    .replace(',', '.')
    .replace(/[^\d.-]/g, '');
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

function formatDate(value?: string | null) {
  if (!value) return 'Não disponível';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Não disponível';
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(date);
}

function formatDateTime(value?: string | null) {
  if (!value) return 'Não disponível';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Não disponível';
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(date);
}

function formatCm3(value: number | null) {
  if (value == null || !Number.isFinite(value)) return 'Não disponível';
  return `${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(value)} cm³`;
}

function formatPercent(value: number | null) {
  if (value == null || !Number.isFinite(value)) return 'Não disponível';
  const sign = value > 0 ? '+' : '';
  return `${sign}${new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format(value)}%`;
}

function flatten(value: unknown, prefix = ''): Array<[string, unknown]> {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => flatten(item, `${prefix}.${index}`));
  }
  if (value && typeof value === 'object') {
    return Object.entries(value as UnknownRecord).flatMap(([key, entry]) => flatten(entry, prefix ? `${prefix}.${key}` : key));
  }
  return [[prefix, value]];
}

function documentDate(documento: DocumentoPacienteApi) {
  const structured = asRecord(documento.structured_data);
  const candidates = [
    structured.data_exame,
    structured.data_realizacao,
    structured.data_coleta,
    structured.exam_date,
    structured.collected_at,
    documento.processed_at,
    documento.uploaded_at,
  ];
  const parsed = candidates
    .map((candidate) => typeof candidate === 'string' ? new Date(candidate) : null)
    .find((date) => date && !Number.isNaN(date.getTime()));
  return parsed || new Date(documento.uploaded_at);
}

function isImagingDocument(documento: DocumentoPacienteApi) {
  const text = [
    documento.document_type,
    documento.file_name,
    documento.clinical_summary,
    documento.extracted_text,
    JSON.stringify(documento.structured_data || {}),
  ].join(' ').toLowerCase();
  return documento.document_type === 'imagem' || /tomografia|ressonancia|ressonância|pet-ct|recist|les[aã]o|n[oó]dulo|volume tumoral/.test(text);
}

function volumeFromDimensions(text: string): number | null {
  const dimensions = text.match(/(\d+(?:[,.]\d+)?)\s*[x×]\s*(\d+(?:[,.]\d+)?)(?:\s*[x×]\s*(\d+(?:[,.]\d+)?))?\s*(cm|mm)\b/i);
  if (!dimensions) return null;
  const unit = dimensions[4].toLowerCase();
  const values = [dimensions[1], dimensions[2], dimensions[3]]
    .filter(Boolean)
    .map((item) => asNumber(item))
    .filter((item): item is number => item !== null)
    .map((item) => unit === 'mm' ? item / 10 : item);
  if (values.length < 2) return null;
  const third = values[2] ?? ((values[0] + values[1]) / 2);
  return (Math.PI / 6) * values[0] * values[1] * third;
}

function extractObservedVolume(documento: DocumentoPacienteApi): number | null {
  const structured = asRecord(documento.structured_data);
  const biomarkers = asArray(documento.extracted_biomarkers);
  const flattened = [
    ...flatten(structured),
    ...flatten(biomarkers),
  ];

  for (const [key, value] of flattened) {
    const lower = key.toLowerCase();
    if (!/volume|tumor|lesao|lesão|recist|diametro|di[aâ]metro/.test(lower)) continue;
    const numeric = asNumber(value);
    if (numeric != null && /cm3|cm³|volume/.test(`${lower} ${String(value).toLowerCase()}`)) return numeric;
  }

  const text = [documento.extracted_text, documento.clinical_summary, JSON.stringify(structured)]
    .filter(Boolean)
    .join(' ');
  const explicitVolume = text.match(/volume(?:\s+tumoral)?[^0-9]{0,24}(\d+(?:[,.]\d+)?)\s*(cm3|cm³|cc|ml)\b/i);
  if (explicitVolume) return asNumber(explicitVolume[1]);
  return volumeFromDimensions(text);
}

function predictedVolumeAt(simulation: SimulationTrajectoryApi, days: number): number | null {
  if (!Array.isArray(simulation.trajectory_data) || !simulation.trajectory_data.length) return null;
  const target = Math.max(0, days);
  const closest = simulation.trajectory_data.reduce((best, current) => {
    const currentDay = asNumber(current.day ?? current.t ?? current.days ?? current.tempo) ?? 0;
    const bestDay = asNumber(best.day ?? best.t ?? best.days ?? best.tempo) ?? 0;
    return Math.abs(currentDay - target) < Math.abs(bestDay - target) ? current : best;
  }, simulation.trajectory_data[0]);

  return asNumber(
    closest.observed_p50
    ?? closest.volume_observado_p50
    ?? closest.V_p50
    ?? closest.V
    ?? closest.c_p50
    ?? closest.C
    ?? closest.tumor_p50
    ?? closest.volume,
  );
}

function sortByDate<T extends { created_at?: string }>(items: T[]) {
  return [...items].sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
}

function buildPerformance(documentos: DocumentoPacienteApi[], simulations: SimulationTrajectoryApi[]) {
  const sortedSimulations = sortByDate(simulations.filter((item) => item.audit_status === 'passed'));
  const imagingDocs = documentos
    .filter(isImagingDocument)
    .map((documento) => ({
      documento,
      date: documentDate(documento),
      observed: extractObservedVolume(documento),
    }))
    .filter((item) => item.observed != null)
    .sort((a, b) => b.date.getTime() - a.date.getTime());

  return imagingDocs.flatMap((doc) => {
    const previousSimulation = sortedSimulations
      .filter((simulation) => simulation.created_at && new Date(simulation.created_at).getTime() < doc.date.getTime())
      .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())[0];
    if (!previousSimulation) return [];
    const days = Math.round((doc.date.getTime() - new Date(previousSimulation.created_at || doc.date).getTime()) / 86_400_000);
    const predicted = predictedVolumeAt(previousSimulation, days);
    if (predicted == null || doc.observed == null) return [];
    const error = doc.observed - predicted;
    const percentError = predicted !== 0 ? (error / predicted) * 100 : null;
    const laterSimulation = sortedSimulations.some((simulation) => new Date(simulation.created_at || 0).getTime() > doc.date.getTime());
    const absPercent = percentError == null ? null : Math.abs(percentError);
    return [{
      id: `${doc.documento.id}-${previousSimulation.id}`,
      data: formatDate(doc.date.toISOString()),
      exame: doc.documento.file_name,
      previsaoAnterior: formatCm3(predicted),
      observado: formatCm3(doc.observed),
      erroAbsoluto: formatCm3(error).replace('cm³', 'cm³'),
      erroPercentual: formatPercent(percentError),
      tendencia: absPercent == null
        ? 'Sem tendência calculável'
        : absPercent <= 10
          ? 'Aderente à previsão'
          : error > 0
            ? 'Observado acima do previsto'
            : 'Observado abaixo do previsto',
      status: laterSimulation ? 'Modelo recalibrado' : 'Nova simulação pendente',
      origem: `Imagem: ${doc.documento.document_type}`,
    }];
  }).slice(0, 6);
}

function confidenceLevel(score: number | null): DigitalTwinConfidenceLevel {
  if (score == null) return 'Baixa';
  if (score >= 78) return 'Alta';
  if (score >= 50) return 'Média';
  return 'Baixa';
}

function buildConfidence(digitalTwin: DigitalTwinApi | null, documentos: DocumentoPacienteApi[], simulations: SimulationTrajectoryApi[]) {
  const confidence = digitalTwin?.confidence;
  const score = asNumber(confidence?.OverallConfidence?.score ?? confidence?.score);
  const motivos: string[] = [];
  const estimatedCount = confidence?.estimatedParameters?.length ?? 0;
  const individualizedCount = confidence?.individualizedParameters?.length ?? 0;
  const dataQuality = asNumber(confidence?.DataQuality?.score);
  const completeness = asNumber(confidence?.ModelCompleteness?.score);

  if (documentos.length < 2) motivos.push('Poucos exames disponíveis para comparar trajetória real e simulada.');
  if (!simulations.length) motivos.push('Nenhuma simulação auditada foi encontrada para o paciente.');
  if (estimatedCount > individualizedCount) motivos.push(`${estimatedCount} parâmetros ainda dependem de estimativa populacional.`);
  if (dataQuality != null && dataQuality < 70) motivos.push(confidence?.DataQuality?.explanation || 'Qualidade dos dados abaixo do ideal para individualização.');
  if (completeness != null && completeness < 70) motivos.push(confidence?.ModelCompleteness?.explanation || 'Completude clínica ainda parcial.');
  if (!motivos.length) motivos.push('Dados clínicos, exames revisados e simulações persistidas estão coerentes para a leitura atual.');

  return {
    nivel: confidenceLevel(score),
    score,
    motivos: motivos.slice(0, 5),
  };
}

function marker(digitalTwin: DigitalTwinApi | null, key: string) {
  const found = Object.entries(digitalTwin?.clinicalProfile.markers || {})
    .find(([name]) => name.toLowerCase().replace(/[^a-z0-9]/g, '') === key.toLowerCase().replace(/[^a-z0-9]/g, ''));
  return found?.[1];
}

function paramNumber(digitalTwin: DigitalTwinApi | null, keys: string[]) {
  const entries = Object.entries(digitalTwin?.parameters || {});
  for (const key of keys) {
    const found = entries.find(([name]) => name.toLowerCase().includes(key.toLowerCase()));
    const number = asNumber(found?.[1]?.value);
    if (number != null) return { value: number, source: found?.[1]?.source || found?.[1]?.label || key };
  }
  return null;
}

function buildFactors(digitalTwin: DigitalTwinApi | null, latestSimulation: SimulationTrajectoryApi | null): DigitalTwinFactor[] {
  const factors: DigitalTwinFactor[] = [];
  const pdl1 = marker(digitalTwin, 'pdl1');
  if (pdl1?.available && pdl1.numeric != null) {
    factors.push({
      id: 'pdl1',
      fator: 'PD-L1',
      influencia: pdl1.numeric >= 50 ? 'Favoreceu eixo imune' : 'Limitou confiança do eixo imune',
      detalhe: `Valor registrado: ${pdl1.numeric}${pdl1.unit || '%'}. O marcador entra na leitura de elegibilidade e resposta imune quando a modalidade inclui imunoterapia.`,
      origem: pdl1.date ? `Exame de ${formatDate(pdl1.date)}` : pdl1.status,
      direcao: pdl1.numeric >= 50 ? 'favoravel' : 'neutro',
    });
  }

  const nlr = paramNumber(digitalTwin, ['nlr']);
  if (nlr) {
    factors.push({
      id: 'nlr',
      fator: 'NLR',
      influencia: nlr.value >= 5 ? 'Aumentou risco inflamatório' : 'Apoiou estabilidade inflamatória',
      detalhe: `Valor usado: ${nlr.value.toFixed(2)}. NLR elevado reduz a confiança da hipótese de resposta imune e aumenta vigilância de confluência.`,
      origem: String(nlr.source),
      direcao: nlr.value >= 5 ? 'risco' : 'favoravel',
    });
  }

  const ldh = paramNumber(digitalTwin, ['ldh']);
  if (ldh) {
    factors.push({
      id: 'ldh',
      fator: 'LDH',
      influencia: ldh.value > 250 ? 'Aumentou vigilância de carga tumoral' : 'Sem sinal metabólico forte',
      detalhe: `Valor usado: ${ldh.value.toFixed(0)}. LDH elevado pesa em carga tumoral, inflamação sistêmica e alertas de confluência.`,
      origem: String(ldh.source),
      direcao: ldh.value > 250 ? 'risco' : 'neutro',
    });
  }

  const ki67 = marker(digitalTwin, 'ki67') || marker(digitalTwin, 'ki-67');
  if (ki67?.available && ki67.numeric != null) {
    factors.push({
      id: 'ki67',
      fator: 'Ki-67',
      influencia: ki67.numeric > 30 ? 'Aumentou velocidade tumoral estimada' : 'Reduziu pressão proliferativa estimada',
      detalhe: `Valor registrado: ${ki67.numeric}${ki67.unit || '%'}. O grau proliferativo influencia o parâmetro de crescimento tumoral.`,
      origem: ki67.date ? `Exame de ${formatDate(ki67.date)}` : ki67.status,
      direcao: ki67.numeric > 30 ? 'risco' : 'favoravel',
    });
  }

  const sensitivity = latestSimulation?.result_summary?.sensitivityAnalysis?.[0];
  if (sensitivity) {
    factors.push({
      id: 'sensitivity',
      fator: sensitivity.parameter,
      influencia: 'Maior influência na simulação auditada',
      detalhe: `${sensitivity.influencePercent}% da variação do resultado foi atribuída a este parâmetro na análise de sensibilidade.`,
      origem: latestSimulation.engine_version || 'Motor de simulação',
      direcao: 'neutro',
    });
  }

  return factors.slice(0, 6);
}

function buildEvolution(digitalTwin: DigitalTwinApi | null, documentos: DocumentoPacienteApi[], simulations: SimulationTrajectoryApi[]): DigitalTwinEvolution {
  const latestSimulation = sortByDate(simulations)[0];
  const confidence = digitalTwin?.confidence;
  const individualized = confidence?.individualizedParameters?.length ?? 0;
  const estimated = confidence?.estimatedParameters?.length ?? 0;

  return {
    versaoModelo: latestSimulation?.engine_version || String(digitalTwin?.regulatoryMetadata?.algorithm_version || 'Versão não informada'),
    dataCriacao: documentos.length
      ? formatDateTime([...documentos].sort((a, b) => new Date(a.uploaded_at).getTime() - new Date(b.uploaded_at).getTime())[0].uploaded_at)
      : formatDateTime(digitalTwin?.generated_at),
    ultimaAtualizacao: formatDateTime(digitalTwin?.generated_at || latestSimulation?.updated_at || latestSimulation?.created_at),
    examesUsados: digitalTwin?.confidence.realDataSources?.documents ?? documentos.length,
    simulacoes: simulations.length,
    parametrosIndividualizados: individualized,
    parametrosEstimados: estimated,
    status: latestSimulation?.audit_status === 'passed'
      ? 'Simulação auditada disponível'
      : estimated > individualized
        ? 'Modelo em construção'
        : 'Modelo pronto para nova simulação',
  };
}

function buildTimeline(documentos: DocumentoPacienteApi[], simulations: SimulationTrajectoryApi[], digitalTwin: DigitalTwinApi | null) {
  const events: Array<DigitalTwinTimelineEvent & { sortMs: number }> = [];
  const firstDocument = [...documentos].sort((a, b) => documentDate(a).getTime() - documentDate(b).getTime())[0];
  if (firstDocument) {
    const date = new Date(firstDocument.uploaded_at);
    events.push({
      id: `created-${firstDocument.id}`,
      tipo: 'Recalibração',
      titulo: 'Modelo criado',
      data: formatDateTime(firstDocument.uploaded_at),
      origem: 'Documentos do paciente',
      registradoPor: 'Sistema',
      impactoModelo: 'Primeira base real para individualizar o Gêmeo Digital.',
      sortMs: date.getTime(),
    });
  }

  documentos.forEach((documento) => {
    const date = documentDate(documento);
    events.push({
      id: `doc-${documento.id}`,
      tipo: 'Exame',
      titulo: documento.file_name,
      data: formatDateTime(date.toISOString()),
      origem: documento.document_type,
      registradoPor: documento.review_status === 'confirmed' ? 'Médico revisor' : 'IA/OCR pendente de revisão',
      impactoModelo: documento.review_status === 'confirmed'
        ? 'Valores confirmados podem alimentar o modelo.'
        : 'Valores aguardam confirmação antes de alimentar o modelo.',
      sortMs: date.getTime(),
    });
  });

  simulations.forEach((simulation) => {
    const date = new Date(simulation.created_at || 0);
    events.push({
      id: `sim-${simulation.id}`,
      tipo: 'Simulação',
      titulo: simulation.audit_status === 'passed' ? 'Simulação auditada' : 'Simulação registrada',
      data: formatDateTime(simulation.created_at),
      origem: simulation.engine_version || 'Motor matemático',
      registradoPor: 'Sistema',
      impactoModelo: simulation.audit_status === 'passed'
        ? 'Resultado central, incerteza e relatório podem ser reutilizados.'
        : 'Resultado exige revisão antes de virar relatório.',
      sortMs: date.getTime(),
    });
  });

  if (digitalTwin?.generated_at) {
    const date = new Date(digitalTwin.generated_at);
    events.push({
      id: 'updated-model',
      tipo: 'Recalibração',
      titulo: 'Modelo recalibrado',
      data: formatDateTime(digitalTwin.generated_at),
      origem: 'Biomarker Engine + Parameter Generator',
      registradoPor: 'Sistema',
      impactoModelo: 'Parâmetros e confiança foram atualizados com o estado composto mais recente.',
      sortMs: date.getTime(),
    });
  }

  return events
    .sort((a, b) => b.sortMs - a.sortMs)
    .slice(0, 12)
    .map(({ id, tipo, titulo, data, origem, registradoPor, impactoModelo }) => ({
      id,
      tipo,
      titulo,
      data,
      origem,
      registradoPor,
      impactoModelo,
    }));
}

export function buildDigitalTwinLifecycle(input: {
  documentos: DocumentoPacienteApi[];
  digitalTwin: DigitalTwinApi | null;
  simulations: SimulationTrajectoryApi[];
}): DigitalTwinLifecycle {
  const latestSimulation = sortByDate(input.simulations)[0] || input.digitalTwin?.latestSimulation || null;
  return {
    desempenho: buildPerformance(input.documentos, input.simulations),
    confianca: buildConfidence(input.digitalTwin, input.documentos, input.simulations),
    fatores: buildFactors(input.digitalTwin, latestSimulation),
    evolucao: buildEvolution(input.digitalTwin, input.documentos, input.simulations),
    timeline: buildTimeline(input.documentos, input.simulations, input.digitalTwin),
  };
}
