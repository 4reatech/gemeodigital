import type { DragEvent } from 'react';
import { useEffect, useMemo, useState, useRef } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useSessaoSimulacao } from '../../contexts/SessaoSimulacaoContext';
import { ClinicalReviewPanel } from '../../components/ClinicalReviewPanel/ClinicalReviewPanel';
import { ClinicalSafetyNotice } from '../../components/ClinicalSafetyNotice/ClinicalSafetyNotice';
import { SimulationActions } from '../../components/SimulationActions/SimulationActions';
import { SimulationResults } from '../../components/SimulationResults/SimulationResults';
import { SimulationToolbox } from '../../components/SimulationToolbox/SimulationToolbox';
import { VirtualPatient } from '../../components/VirtualPatient/VirtualPatient';
import { RelatorioPDFTemplate } from '../../components/RelatorioPDFTemplate/RelatorioPDFTemplate';
import { exportarRelatorioParaPDF } from '../../utils/exportarRelatorioParaPDF';
import { getUsuarioSessao } from '../../utils/session';
import {
  getPatient,
  getPatientDigitalTwin,
  listPatientDocuments,
  listPatientSimulationTreatments,
  runPatientSimulation,
  type DigitalTwinApi,
  type DocumentoPacienteApi,
  type SimulationTrajectoryApi,
} from '../../utils/api';
import { avaliarGateSimulacao, type AvaliacaoGateSimulacao } from '../../utils/simulationGate';
import type { CancerProfile, SimulationSummary, SimulationTreatment, TreatmentRisk } from '../../types/simulacao';
import type { Paciente } from '../../types/paciente';
import type { DadosRelatorio } from '../../types/relatorio';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import './EnsaioInSilico.css';

/* ─────────────────────────────────────────────
   FUNÇÕES UTILITÁRIAS DO MOTOR DE SIMULAÇÃO
   Estas funções são usadas exclusivamente dentro
   desta página para calcular os resultados do ensaio.
   ───────────────────────────────────────────── */

/* Limita um número entre um mínimo e um máximo.
   Exemplo: clamp(120, 0, 100) → 100
   Usada para garantir que toxicidade e chanceResposta
   nunca saiam da escala de 0–100. */
function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function hashRelatorio(input: string) {
  let hash = 0;
  for (let index = 0; index < input.length; index += 1) {
    hash = ((hash << 5) - hash + input.charCodeAt(index)) | 0;
  }
  return `ONC-${Math.abs(hash).toString(16).toUpperCase().padStart(8, '0')}`;
}

function dataPorExtenso(data: Date) {
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/* Converte um número de toxicidade calculado em um nível de risco textual.
   ≥ 68 → 'alto' | ≥ 38 → 'medio' | abaixo → 'baixo'
   O resultado alimenta o campo `risco` do SimulationSummary
   e define a cor/mensagem exibida no painel de resultados. */
function getRiskByToxicity(toxicidade: number): TreatmentRisk {
  if (toxicidade >= 68) return 'alto';
  if (toxicidade >= 38) return 'medio';
  return 'baixo';
}

/* Detecta o perfil oncológico do paciente a partir do texto
   do diagnóstico e do protocolo registrados no backend.
   Retorno possível: 'cpnpc' | 'melanoma' | 'renal' | 'todos'
   O perfil é usado para:
   - filtrar quais tratamentos aparecem na biblioteca lateral
   - ajustar a baseline de resposta no buildSummary
   - exibir o rótulo correto no cabeçalho do ensaio */
function getCancerProfile(paciente?: Paciente): CancerProfile {
  const text = `${paciente?.diagnostico ?? ''} ${paciente?.protocolo ?? ''}`.toLowerCase();
  if (text.includes('pancre')) return 'pancreas';
  if (text.includes('colorretal') || text.includes('colon') || text.includes('reto')) return 'colorretal';
  if (text.includes('mama')) return 'mama';
  if (text.includes('gastr')) return 'gastrico';
  if (text.includes('prostata')) return 'prostata';
  if (text.includes('melanoma')) return 'melanoma';
  if (text.includes('renal')) return 'renal';
  if (text.includes('cpnpc')) return 'cpnpc';
  if (text.includes('pulmonar') || text.includes('pulmao') || text.includes('nsclc')) return 'pulmao';
  return 'todos';
}

/* Converte o CancerProfile (chave interna) em texto legível para o usuário.
   Exibido no cabeçalho do ensaio e na biblioteca de tratamentos. */
function getCancerLabel(profile: CancerProfile) {
  const labels: Record<CancerProfile, string> = {
    cpnpc: 'CPNPC / NSCLC',
    pulmao: 'Câncer de pulmao',
    mama: 'Câncer de mama',
    melanoma: 'Melanoma',
    renal: 'Carcinoma renal',
    colorretal: 'Câncer colorretal',
    gastrico: 'Câncer gastrico',
    pancreas: 'Câncer de pancreas',
    prostata: 'Câncer de prostata',
    outro: 'Outro tumor solido',
    todos: 'Perfil oncológico',
  };
  return labels[profile];
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? value as Record<string, unknown> : {};
}

function asNumber(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function asStringArray(value: unknown) {
  return Array.isArray(value) ? value.map(String) : [];
}

function trajectoryPointAt(points: Array<Record<string, number>>, days: number) {
  if (!points.length) return null;
  return points.reduce((closest, point) => (
    Math.abs(Number(point.t) - days) < Math.abs(Number(closest.t) - days) ? point : closest
  ), points[0]);
}

function projectionColor(deltaPercent: number | null): 'verde' | 'amarelo' | 'laranja' | 'vermelho' {
  if (deltaPercent == null) return 'laranja';
  if (deltaPercent <= -30) return 'verde';
  if (deltaPercent < 0) return 'amarelo';
  if (deltaPercent === 0) return 'laranja';
  return 'vermelho';
}

function averageNumber(values: Array<number | null | undefined>) {
  const valid = values.filter((value): value is number => typeof value === 'number' && Number.isFinite(value));
  if (!valid.length) return null;
  return Math.round(valid.reduce((sum, value) => sum + value, 0) / valid.length);
}

function treatmentSearchText(treatments: SimulationTreatment[]) {
  return treatments
    .map((item) => `${item.id} ${item.nome} ${item.descricao} ${item.indicacao} ${(item.biomarcadores || []).join(' ')}`)
    .join(' ')
    .toLowerCase();
}

function markerStatus(digitalTwin: DigitalTwinApi | null, used: Record<string, unknown>, key: string) {
  const usedMarkers = asRecord(asRecord(used.clinicalProfile).markers);
  return String(digitalTwin?.clinicalProfile.markers?.[key]?.status || asRecord(usedMarkers[key]).status || '').toLowerCase();
}

function markerNumeric(digitalTwin: DigitalTwinApi | null, used: Record<string, unknown>, key: string) {
  const usedMarkers = asRecord(asRecord(used.clinicalProfile).markers);
  return asNumber(digitalTwin?.clinicalProfile.markers?.[key]?.numeric ?? asRecord(usedMarkers[key]).numeric);
}

function calculateAdjustedClinicalBenefit(
  orrLiteratura: number | null,
  projectedDrop: number,
  treatments: SimulationTreatment[],
  paciente: Paciente,
  digitalTwin: DigitalTwinApi | null,
  used: Record<string, unknown>,
) {
  const base = orrLiteratura ?? averageNumber(treatments.map((item) => item.impactoResposta)) ?? projectedDrop;
  const text = treatmentSearchText(treatments);
  const metrics = asRecord(used.metrics);
  const clinicalParameters = asRecord(used.clinicalParameters);
  let multiplier = 1;

  const pdL1 = markerNumeric(digitalTwin, used, 'pd_l1');
  const nlr = asNumber(asRecord(metrics.nlr).value);
  const r = asNumber(asRecord(clinicalParameters.r).value);
  const linha = `${paciente.linhaTratamento || ''} ${paciente.protocolo || ''}`.toLowerCase();

  if (/anti-pd|pembro|nivol|atezo|durval|ipilimum|imunoterapia/.test(text)) {
    if (pdL1 != null && pdL1 >= 50) multiplier *= 1.35;
    else if (pdL1 != null && pdL1 >= 1) multiplier *= 1.1;
  }
  if (/egfr|osimertinibe/.test(text) && markerStatus(digitalTwin, used, 'egfr') === 'positive') multiplier *= 1.2;
  if (/braf|mek|dabraf|trametinibe/.test(text) && markerStatus(digitalTwin, used, 'braf_v600') === 'positive') multiplier *= 1.15;
  if (/msi|dmmr|pembro|nivol|dostarlimabe/.test(text) && markerStatus(digitalTwin, used, 'msi') === 'positive') multiplier *= 1.4;
  if (/kras g12c|sotorasibe|adagrasibe/.test(text) && markerStatus(digitalTwin, used, 'kras_g12c') === 'positive') multiplier *= 1.1;

  if (paciente.ecog >= 2) multiplier *= 0.8;
  if (/\b3l\b|3l\+|terceira|3ª|3a/.test(linha)) multiplier *= 0.7;
  if (r != null && r > 0.06) multiplier *= 0.85;
  if (nlr != null && nlr > 5) multiplier *= 0.8;

  return clamp(Math.round(base * multiplier), 0, 95);
}

function treatmentConflictReason(current: SimulationTreatment[], next: SimulationTreatment) {
  const groupOf = (item: SimulationTreatment) => {
    const text = treatmentSearchText([item]);
    if (/sotorasibe|adagrasibe|kras g12c/.test(text)) return 'kras_g12c';
    if (/pembro|nivolumabe|atezolizumabe|durvalumabe|anti-pd-1|anti-pd-l1/.test(text) && !/ipilimumabe|ctla/.test(text)) return 'pd1_pdl1';
    if (/osimertinibe|erlotinibe|gefitinibe|afatinibe|egfr/.test(text)) return 'egfr_tki';
    if (/alectinibe|lorlatinibe|brigatinibe|crizotinibe|alk/.test(text)) return 'alk_tki';
    return null;
  };
  const nextGroup = groupOf(next);
  if (!nextGroup) return '';
  const conflict = current.find((item) => groupOf(item) === nextGroup);
  if (!conflict) return '';
  if (nextGroup === 'pd1_pdl1') return `${next.nome} e ${conflict.nome} sao alternativas de checkpoint PD-1/PD-L1; escolha apenas uma ou use um protocolo combinado já cadastrado.`;
  if (nextGroup === 'kras_g12c') return `${next.nome} e ${conflict.nome} sao alternativas KRAS G12C; simule uma por vez.`;
  return `${next.nome} e ${conflict.nome} pertencem ao mesmo grupo terapêutico; simule uma alternativa por vez.`;
}

/* Monta o resumo visual a partir da simulacao real salva no backend.
   os relevantes ao perfil tumoral do paciente atual.
   Tratamentos com perfis: ['todos'] sempre aparecem (ex: corticoide, fisioterapia).
   Usada com useMemo para não reprocessar a cada render. */
/* ─────────────────────────────────────────────
   MOTOR PRINCIPAL DA SIMULAÇÃO
   buildSummary — recebe os tratamentos arrastados
   e calcula todos os resultados exibidos no painel direito.

   ENTRADAS:
   - appliedTreatments: lista de tratamentos que o usuário aplicou
   - paciente: dados clínicos do paciente atual (score, status, métricas)
   - perfilTumoral: perfil detectado por getCancerProfile()

   SAÍDA: SimulationSummary com:
   - chanceResposta (0–94%): probabilidade simulada de resposta
   - toxicidade (8–96): índice de toxicidade da combinação
   - risco: 'baixo' | 'medio' | 'alto'
   - interacao: texto descritivo da interação medicamentosa
   - tumor90d: array com 4 pontos de projeção tumoral em 90 dias
   - previsao / alerta / recomendacao: textos clínicos gerados

   LÓGICA DE CÁLCULO (simplificada para protótipo):
   1. baseline de resposta varia por tipo tumoral (42–48%)
   2. cada tratamento contribui com impactoResposta e impactoRisco
   3. tratamentos de alto risco penalizam chanceResposta e aumentam toxicidade
   4. imunoterapias combinadas (2+) somam penalidade de 16 por excedente
   5. scoreRisco do paciente reduz chanceResposta proporcionalmente
   ───────────────────────────────────────────── */
function buildSummary(
  appliedTreatments: SimulationTreatment[],
  paciente: Paciente,
  perfilTumoral: CancerProfile,
  digitalTwin: DigitalTwinApi | null,
  latestSimulation: SimulationTrajectoryApi | null,
): SimulationSummary {
  if (!appliedTreatments.length) {
    return {
      previsao: 'Nenhuma trajetoria real salva ainda. Execute a simulação para calcular o Onconexo a partir dos exames carregados.',
      perfilTumoral,
      risco: 'baixo',
      chanceResposta: 0,
      interacao: 'Baixa',
      tempoEfeito: 'Aguardando protocolo',
      alerta: 'Risco dentro da zona segura antes da simulação.',
      recomendacao: 'Selecione um tratamento disponível para o perfil real do paciente e execute a simulação.',
      toxicidade: 0,
      beneficio: 0,
      tumor90d: [0, 0, 0, 0],
      tumor90dValores: ['Hoje', '30d', '60d', '90d'].map((label) => ({ label, volume: null, deltaPercent: null, color: 'laranja' })),
      comparativo90d: {
        semTratamento90d: null,
        comTratamento90d: null,
        ganhoCm3: null,
        variacaoSemTratamento: null,
        variacaoComTratamento: null,
      },
      orrLiteratura: null,
      pfsMedianoMeses: null,
      osMedianoMeses: null,
      orgaosRisco: [],
      monitoramento: [],
    };
  }

  const used = asRecord(latestSimulation?.parameters_used);
  const projection = asRecord(used.treatmentProjection);
  const pseudoprogression = asRecord(used.pseudoprogression || digitalTwin?.pseudoprogression);
  const pseudoProjected = asRecord(pseudoprogression.projected);
  const pseudoDeltas = asRecord(pseudoprogression.deltas);
  const sensitivity = asRecord(used.sensitivity || latestSimulation?.sensitivity_analysis);
  const uncertainty = asRecord(used.uncertaintyPropagation || latestSimulation?.uncertainty_propagation);
  const confidence = asRecord(used.confidence || digitalTwin?.confidence);
  const aiNarrative = asRecord(used.aiNarrative);
  const warnings = asStringArray(projection.warnings);
  const bliss = asRecord(projection.bliss);
  const stc = asNumber(projection.stc);
  const points = latestSimulation?.trajectory_data ?? [];
  const baselinePoints = Array.isArray(used.baselineTrajectoryData)
    ? used.baselineTrajectoryData as Array<Record<string, number>>
    : [];
  const first = points[0];
  const p30 = trajectoryPointAt(points, 30);
  const p60 = trajectoryPointAt(points, 60);
  const p90 = trajectoryPointAt(points, 90);
  const baseP90 = trajectoryPointAt(baselinePoints, 90);
  const baseVolume = asNumber(first?.c_p50);
  const finalVolume = asNumber(p90?.c_p50 ?? points.at(-1)?.c_p50);
  const viableTumorVolume90d = asNumber(p90?.tumor_p50 ?? pseudoProjected.viableTumorVolume);
  const inflammatoryVolume90d = asNumber(p90?.inflam_p50 ?? pseudoProjected.inflammatoryVolume);
  const observedVolume90d = asNumber(p90?.observed_p50 ?? p90?.c_p50 ?? pseudoProjected.observedVolume);
  const baselineBaseVolume = asNumber((baselinePoints[0] ?? first)?.c_p50);
  const baselineFinalVolume = asNumber(baseP90?.c_p50 ?? baselinePoints.at(-1)?.c_p50);
  const tumor90d = [first, p30, p60, p90].map((point) => {
    const value = asNumber(point?.c_p50);
    if (!baseVolume || value == null) return 0;
    return clamp(Math.round((value / baseVolume) * 100), 2, 100);
  });
  const tumor90dValores = [
    { label: 'Hoje', point: first },
    { label: '30d', point: p30 },
    { label: '60d', point: p60 },
    { label: '90d', point: p90 },
  ].map(({ label, point }) => {
    const volume = asNumber(point?.c_p50);
    const deltaPercent = baseVolume && volume != null ? Math.round((volume / baseVolume - 1) * 100) : null;
    return {
      label,
      volume: volume == null ? null : Number(volume.toFixed(2)),
      deltaPercent,
      color: projectionColor(deltaPercent),
    };
  });
  const projectedDrop = baseVolume && finalVolume != null
    ? clamp(Math.round((1 - finalVolume / baseVolume) * 100), 0, 94)
    : 0;
  const fallbackToxicity = appliedTreatments.reduce((sum, item) => sum + item.impactoRisco, 0);
  const realToxicidade = appliedTreatments.length
    ? clamp(Math.round((stc ?? fallbackToxicity / 100) * 100), 8, 96)
    : 0;
  const realRisco = getRiskByToxicity(realToxicidade);
  const realInteracao = bliss.classification === 'synergy' || realToxicidade >= 68
    ? 'Alta'
    : bliss.classification === 'antagonism' || realToxicidade >= 38
      ? 'Moderada'
      : 'Baixa';
  const realChanceResposta = appliedTreatments.length ? projectedDrop : 0;
  const parametrosEstimados = asStringArray(confidence.estimatedParameters);
  const parametrosIndividualizados = asStringArray(confidence.individualizedParameters);
  const orrLiteratura = averageNumber(appliedTreatments.map((item) => item.orr ?? null));
  const pfsMedianoMeses = averageNumber(appliedTreatments.map((item) => item.pfsMeses ?? null));
  const osMedianoMeses = averageNumber(appliedTreatments.map((item) => item.osMeses ?? null));
  const clinicalBenefit = calculateAdjustedClinicalBenefit(orrLiteratura, realChanceResposta, appliedTreatments, paciente, digitalTwin, used);
  const orgaosRisco = Array.from(new Set(appliedTreatments.flatMap((item) => item.orgaosRisco || []))).slice(0, 6);
  const monitoramento = Array.from(new Set(appliedTreatments.flatMap((item) => item.monitoramento || []))).slice(0, 6);
  const variacaoSemTratamento = baselineBaseVolume && baselineFinalVolume != null
    ? Math.round((baselineFinalVolume / baselineBaseVolume - 1) * 100)
    : null;
  const variacaoComTratamento = baseVolume && finalVolume != null
    ? Math.round((finalVolume / baseVolume - 1) * 100)
    : null;

  if (Date.now() >= 0) return {
    previsao:
      String(aiNarrative.text || '') ||
      (latestSimulation
        ? `Trajetoria calculada a partir dos exames reais do paciente. O modelo projeta variação de ${realChanceResposta}% na carga tumoral em 90 dias.`
        : 'Nenhuma trajetoria real salva ainda. Execute a simulação para calcular o Onconexo a partir dos exames carregados.'),
    perfilTumoral,
    risco: realRisco,
    chanceResposta: realChanceResposta,
    interacao: realInteracao,
    tempoEfeito: appliedTreatments.map((item) => item.tempoEfeito)[0] ?? 'Aguardando protocolo',
    alerta:
      warnings.length
        ? warnings.join(' ')
        : realRisco === 'alto'
          ? `Os calculos sugerem risco aumentado para ${getCancerLabel(perfilTumoral).toLowerCase()}; revisar dose, função renal/hepática e janela terapeutica.`
          : 'Nenhuma incompatibilidade clínico-molecular foi retornada pelo backend para os tratamentos selecionados.',
    recomendacao:
      appliedTreatments.length
        ? 'Considerar reavaliar exames seriados e confirmar tendência clínica antes de registrar decisão terapeutica.'
        : 'Selecione um tratamento disponível para o perfil real do paciente e execute a simulação.',
    toxicidade: realToxicidade,
    beneficio: clinicalBenefit,
    tumor90d,
    tumor90dValores,
    comparativo90d: {
      semTratamento90d: baselineFinalVolume == null ? null : Number(baselineFinalVolume.toFixed(2)),
      comTratamento90d: finalVolume == null ? null : Number(finalVolume.toFixed(2)),
      ganhoCm3: baselineFinalVolume != null && finalVolume != null ? Number((baselineFinalVolume - finalVolume).toFixed(2)) : null,
      variacaoSemTratamento,
      variacaoComTratamento,
    },
    orrLiteratura,
    pfsMedianoMeses,
    osMedianoMeses,
    orgaosRisco,
    monitoramento,
    narrativaIa: String(aiNarrative.text || ''),
    confiancaModelo: String(confidence.zone || digitalTwin?.confidence.zone || ''),
    parametrosEstimados,
    parametrosIndividualizados,
    pseudoProgressionIndex: asNumber(pseudoprogression.ppi ?? latestSimulation?.pseudoprogression_index),
    pseudoProgressionClassification: String(pseudoprogression.classification || latestSimulation?.pseudoprogression_classification || 'Padrão indeterminado'),
    pseudoProgressionConfidence: String(pseudoprogression.confidence || latestSimulation?.pseudoprogression_confidence || ''),
    pseudoProgressionJustification: String(pseudoprogression.justification || ''),
    viableTumorVolume90d: viableTumorVolume90d == null ? null : Number(viableTumorVolume90d.toFixed(2)),
    inflammatoryVolume90d: inflammatoryVolume90d == null ? null : Number(inflammatoryVolume90d.toFixed(2)),
    observedVolume90d: observedVolume90d == null ? null : Number(observedVolume90d.toFixed(2)),
    pseudoProgressionDeltas: {
      viableTumorPercent: asNumber(pseudoDeltas.viableTumorPercent),
      inflammatoryPercent: asNumber(pseudoDeltas.inflammatoryPercent),
      observedPercent: asNumber(pseudoDeltas.observedPercent),
      ctDnaPercent: asNumber(pseudoDeltas.ctDnaPercent),
    },
    confidenceBreakdown: [
      { label: 'Qualidade dos dados', data: asRecord(confidence.DataQuality) },
      { label: 'Completude clínica', data: asRecord(confidence.ClinicalConfidence) },
      { label: 'Estabilidade matematica', data: asRecord(confidence.MathematicalConfidence) },
      { label: 'Variância da simulação', data: asRecord(confidence.SimulationConfidence) },
      { label: 'Completude do modelo', data: asRecord(confidence.ModelCompleteness) },
    ].map((item) => ({
      label: item.label,
      score: asNumber(item.data.score),
      explanation: String(item.data.explanation || ''),
    })),
    sensitivityAnalysis: Array.isArray(sensitivity.ranked)
      ? sensitivity.ranked.map((item) => {
        const row = asRecord(item);
        return {
          parameter: String(row.parameter || ''),
          influencePercent: asNumber(row.influencePercent) ?? 0,
          method: String(row.method || ''),
        };
      }).filter((item) => item.parameter)
      : [],
    uncertaintySources: Array.isArray(uncertainty.propagatedSources)
      ? uncertainty.propagatedSources.map(String)
      : [],
  };

  /* Sem tratamentos aplicados: retorna estado inicial neutro */
  if (!appliedTreatments.length) {
    return {
      previsao: 'Os resultados aparecerão após a aplicação de um ou mais tratamentos.',
      perfilTumoral,
      risco: 'baixo',
      chanceResposta: 0,
      interacao: 'Baixa',
      tempoEfeito: 'Aguardando protocolo',
      alerta: 'Nenhuma incompatibilidade crítica identificada.',
      recomendacao: 'Arraste um tratamento para iniciar o ensaio in silico.',
      toxicidade: 35,
      beneficio: 12,
      tumor90d: [72, 68, 61, 58], /* curva de referência sem intervenção */
    };
  }

  /* Risco base do paciente: crítico penaliza mais, estável penaliza menos */
  const baselineRisk = paciente.status === 'critico'
    ? 18
    : paciente.status === 'risco-biologico'
      ? 14
      : paciente.status === 'monitoramento' || paciente.status === 'atencao'
        ? 10
        : 4;

  /* Resposta base por tipo tumoral: melanoma responde melhor à imunoterapia */
  const baselineResponse = perfilTumoral === 'melanoma' ? 48 : perfilTumoral === 'renal' ? 44 : 42;

  /* Bônus quando tratamentos coincidem com o perfil do paciente */
  const matchedTreatments = appliedTreatments.filter(
    (item) => item.perfis.includes(perfilTumoral) || item.perfis.includes('todos'),
  ).length;
  const profileBonus = matchedTreatments * 4;

  /* Soma os impactos de todos os tratamentos sobre resposta e risco */
  const responseImpact = appliedTreatments.reduce(
    (sum, item) => sum + item.impactoResposta,
    baselineResponse + profileBonus,
  );
  const riskImpact = appliedTreatments.reduce(
    (sum, item) => sum + item.impactoRisco,
    22 + baselineRisk,
  );

  /* Penalidades extras por combinações perigosas */
  const highRiskCount = appliedTreatments.filter((item) => item.risco === 'alto').length;
  const immunotherapyCount = appliedTreatments.filter((item) => item.descricao.includes('Anti-')).length;

  /* Toxicidade final: soma risco base + penalidade por alto risco + sobreposição de imunoterapia */
  const toxicidade = clamp(
    riskImpact + highRiskCount * 12 + Math.max(immunotherapyCount - 1, 0) * 16,
    8, 96,
  );

  /* Chance de resposta: descontando tratamentos arriscados e score de risco do paciente */
  const chanceResposta = clamp(
    responseImpact - highRiskCount * 4 - Math.round(paciente.scoreRisco / 2),
    18, 94,
  );

  const risco = getRiskByToxicity(toxicidade);
  const interacao = toxicidade >= 68 ? 'Alta' : toxicidade >= 38 ? 'Moderada' : 'Baixa';

  /* Curva de benefício espelhada na chanceResposta (usada no gráfico) */
  const benefitCurve = clamp(chanceResposta, 20, 92);

  /* Queda tumoral em 90 dias: quanto maior a resposta, maior a queda */
  const tumorDrop = clamp(Math.round(chanceResposta / 4), 8, 24);

  /* Textos clínicos gerados dinamicamente conforme a chanceResposta e o risco */
  return {
    previsao:
      chanceResposta >= 72
        ? `Paciente com ${getCancerLabel(perfilTumoral).toLowerCase()} apresenta tendência de resposta favorável, desde que biomarcadores e sintomas permaneçam sob monitoramento.`
        : chanceResposta >= 50
          ? `Tendência de melhora moderada para ${getCancerLabel(perfilTumoral).toLowerCase()}, com necessidade de revisar NLR, LDH e sinais de toxicidade antes do próximo ciclo.`
          : 'Resposta clínica incerta. O modelo sugere cautela, atualização de exames e reavaliação antes de intensificar a conduta.',
    perfilTumoral,
    risco,
    chanceResposta,
    interacao,
    /* Tempo de efeito do primeiro tratamento aplicado (apenas o primeiro, por simplicidade) */
    tempoEfeito: appliedTreatments.map((item) => item.tempoEfeito)[0] ?? '2 a 6 horas',
    alerta:
      risco === 'alto'
        ? `Combinação com risco aumentado para ${getCancerLabel(perfilTumoral).toLowerCase()}. Revisar dose, janela terapêutica e sinais vitais.`
        : risco === 'medio'
          ? 'Há risco moderado de interação. Recomenda-se monitoramento laboratorial e clínico nas próximas horas.'
          : 'Nenhuma incompatibilidade crítica identificada para a combinação atual.',
    recomendacao:
      risco === 'alto'
        ? 'Considerar redução de dose, escalonamento gradual ou confirmação iRECIST antes de registrar decisão clínica.'
        : 'Monitorar sinais vitais, biomarcadores e resposta clínica após 6 horas.',
    toxicidade,
    beneficio: benefitCurve,
    /* 4 pontos da curva tumoral: baseline 76%, depois cai conforme tumorDrop */
    tumor90d: [
      76,
      clamp(70 - tumorDrop / 3, 38, 82),
      clamp(62 - tumorDrop / 2, 28, 78),
      clamp(58 - tumorDrop,    18, 74),
    ],
  };
}

/* ─────────────────────────────────────────────
   COMPONENTE PRINCIPAL DA PÁGINA
   Rota: /pacientes/:id/simulacao
   Conecta: SimulationToolbox (esquerda) + VirtualPatient (centro)
            + SimulationResults (direita)
   ───────────────────────────────────────────── */
export function EnsaioInSilico() {
  const { id } = useParams();
  const location = useLocation();
  const { pacienteId, iniciarSimulacao } = useSessaoSimulacao();
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const [documentos, setDocumentos] = useState<DocumentoPacienteApi[]>([]);
  const [carregandoPaciente, setCarregandoPaciente] = useState(true);
  const [erroPaciente, setErroPaciente] = useState('');
  const preSimulacaoConfirmada = Boolean((location.state as { preSimulacaoConfirmada?: boolean } | null)?.preSimulacaoConfirmada);
  const gateSimulacao = useMemo(() => paciente ? avaliarGateSimulacao(paciente, documentos) : null, [paciente, documentos]);
  const podeExibirResultados = Boolean(
    gateSimulacao?.botaoHabilitado && (gateSimulacao.estado === 3 || preSimulacaoConfirmada),
  );

  useEffect(() => {
    if (!id) {
      setPaciente(null);
      setCarregandoPaciente(false);
      setErroPaciente('Paciente não informado para iniciar a simulação.');
      return undefined;
    }

    let cancelado = false;
    setCarregandoPaciente(true);
    setErroPaciente('');

    Promise.all([
      getPatient(id),
      listPatientDocuments(id).catch(() => [] as DocumentoPacienteApi[]),
    ])
      .then(([dados, docs]) => {
        if (!cancelado) {
          setPaciente(dados);
          setDocumentos(docs);
        }
      })
      .catch((error) => {
        if (!cancelado) {
          setPaciente(null);
          setErroPaciente(error instanceof Error ? error.message : 'Paciente não encontrado para iniciar a simulação.');
        }
      })
      .finally(() => {
        if (!cancelado) setCarregandoPaciente(false);
      });

    return () => {
      cancelado = true;
    };
  }, [id]);

  useEffect(() => {
    if (id && paciente && podeExibirResultados && pacienteId !== id) iniciarSimulacao(id);
  }, [id, paciente, pacienteId, podeExibirResultados, iniciarSimulacao]);

  if (!id || carregandoPaciente || !paciente) {
    return (
      <MainLayout withSidebar>
        <div className="tela-carregamento">
          {carregandoPaciente ? (
            <p>Carregando Onconexo do paciente...</p>
          ) : !paciente ? (
            <>
              <p>{erroPaciente || 'Paciente não encontrado para iniciar a simulação.'}</p>
              <Link to="/pacientes">Voltar para pacientes</Link>
            </>
          ) : (
            <p>Preparando sessão do Onconexo...</p>
          )}
        </div>
      </MainLayout>
    );
  }

  if (!gateSimulacao || !podeExibirResultados) {
    return <TelaGateSimulacao paciente={paciente} gate={gateSimulacao} />;
  }

  if (pacienteId !== id) {
    return (
      <MainLayout withSidebar>
        <div className="tela-carregamento">
          <p>Preparando sessão do Onconexo...</p>
        </div>
      </MainLayout>
    );
  }

  return <EnsaioInSilicoConteudo paciente={paciente} documentos={documentos} />;
}

function TelaGateSimulacao({ paciente, gate }: { paciente: Paciente; gate: AvaliacaoGateSimulacao | null }) {
  if (!gate) {
    return (
      <MainLayout withSidebar>
        <div className="tela-carregamento">
          <p>Não foi possível avaliar os pré-requisitos da simulação.</p>
          <Link to={`/pacientes/${paciente.id}`}>Voltar ao perfil</Link>
        </div>
      </MainLayout>
    );
  }

  const pendencias = [
    ...gate.camposClinicosFaltantes,
    ...gate.bloqueios,
    ...gate.gruposUniversais.filter((item) => item.status !== 'presente').map((item) => item.titulo),
    ...gate.requisitosModalidade.filter((item) => item.status !== 'presente').map((item) => item.titulo),
    ...gate.requisitosTumor.filter((item) => item.status !== 'presente').map((item) => item.titulo),
  ].slice(0, 8);

  return (
    <MainLayout withSidebar>
      <div className="pagina-ensaio pagina-ensaio--bloqueada">
        <IndicadorConfiancaSimulacao gate={gate} />
        <section className={`ensaio-gate-bloqueado ensaio-gate-bloqueado--${gate.zonaConfianca}`}>
          <span>{gate.estadoRotulo}</span>
          <h1>{gate.estado === 2 ? 'Revisão pre-simulação obrigatória' : 'Simulação bloqueada por segurança clínica'}</h1>
          <p>
            {gate.estado === 2
              ? 'Os mínimos permitem uma simulação com confiança parcial, mas o médico precisa revisar os parâmetros estimados antes de abrir o Onconexo.'
              : 'O Onconexo não deve exibir resultados enquanto os dados clínicos obrigatórios, exames mínimos ou bloqueios de incompatibilidade não forem resolvidos.'}
          </p>
          {pendencias.length ? (
            <div className="ensaio-gate-bloqueado__lista">
              {pendencias.map((item) => <strong key={item}>{item}</strong>)}
            </div>
          ) : null}
          <Link to={`/pacientes/${paciente.id}`}>Revisar perfil e pré-requisitos</Link>
        </section>
      </div>
    </MainLayout>
  );
}

function IndicadorConfiancaSimulacao({ gate }: { gate: AvaliacaoGateSimulacao }) {
  const pendencias = [
    ...gate.camposClinicosFaltantes,
    ...gate.gruposUniversais.filter((item) => item.status !== 'presente').map((item) => item.titulo),
    ...gate.requisitosModalidade.filter((item) => item.status !== 'presente').map((item) => item.titulo),
  ].slice(0, 4);

  return (
    <section className={`ensaio-confianca ensaio-confianca--${gate.zonaConfianca}`}>
      <div>
        <span>{gate.estadoRotulo}</span>
        <strong>{gate.confiancaRotulo}</strong>
      </div>
      <p>{gate.confiancaDescricao}</p>
      <div className="ensaio-confianca__dados">
        <span>BSA {gate.bsa ? `${gate.bsa.toFixed(2)} m²` : 'ausente'}</span>
        <span>CrCl {gate.clearanceCreatinina ? `${gate.clearanceCreatinina.toFixed(0)} mL/min` : 'ausente'}</span>
        {pendencias.length ? <span>Pendências: {pendencias.join(', ')}</span> : <span>Sem pendência crítica no gate atual</span>}
      </div>
    </section>
  );
}

function EnsaioInSilicoConteudo({ paciente, documentos }: { paciente: Paciente; documentos: DocumentoPacienteApi[] }) {
  const {
    tratamentosAplicados: appliedTreatments,
    setTratamentosAplicados: setAppliedTreatments,
    mensagem: message,
    setMensagem: setMessage,
    arrastandoSobreBoneco: isDragOver,
    setArrastandoSobreBoneco: setIsDragOver,
    recalculando: recalculating,
    setRecalculando: setRecalculating,
    modalClinico,
    setModalClinico,
  } = useSessaoSimulacao();

  const refPDF = useRef<HTMLDivElement>(null);
  const gateSimulacao = useMemo(() => avaliarGateSimulacao(paciente, documentos), [paciente, documentos]);
  const [digitalTwin, setDigitalTwin] = useState<DigitalTwinApi | null>(null);
  const [latestSimulation, setLatestSimulation] = useState<SimulationTrajectoryApi | null>(null);
  const [tratamentosDisponiveis, setTratamentosDisponiveis] = useState<SimulationTreatment[]>([]);
  const [erroSimulacao, setErroSimulacao] = useState('');
  const perfilTumoral = digitalTwin?.clinicalProfile.cancerGroup || getCancerProfile(paciente);

  useEffect(() => {
    let cancelado = false;
    setErroSimulacao('');
    Promise.all([
      getPatientDigitalTwin(paciente.id),
      listPatientSimulationTreatments(paciente.id),
    ])
      .then(([twin, library]) => {
        if (cancelado) return;
        setDigitalTwin(twin);
        setLatestSimulation(twin.latestSimulation || null);
        setTratamentosDisponiveis(library.treatments);
        setAppliedTreatments((current) => current.filter((item) => library.treatments.some((available) => available.id === item.id)));
      })
      .catch((error) => {
        if (!cancelado) {
          setErroSimulacao(error instanceof Error ? error.message : 'Não foi possível carregar o Onconexo real.');
          setTratamentosDisponiveis([]);
        }
      });
    return () => {
      cancelado = true;
    };
  }, [paciente.id, setAppliedTreatments]);

  const appliedIds = appliedTreatments.map((item) => item.id);
  const codigosSimulados = useMemo(() => {
    const used = asRecord(latestSimulation?.parameters_used);
    const projection = asRecord(used.treatmentProjection);
    const selected = Array.isArray(projection.selected) ? projection.selected : [];
    return selected
      .map((item) => String(asRecord(item).code || asRecord(item).id || ''))
      .filter(Boolean)
      .sort();
  }, [latestSimulation]);
  const simulacaoPendente = appliedIds.length > 0 && appliedIds.slice().sort().join('|') !== codigosSimulados.join('|');

  const summary = useMemo(
    () => buildSummary(appliedTreatments, paciente, perfilTumoral, digitalTwin, latestSimulation),
    [appliedTreatments, paciente, perfilTumoral, digitalTwin, latestSimulation],
  );
  const ultimaSimulacaoSalvaEm = latestSimulation?.created_at
    ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(latestSimulation.created_at))
    : null;

  const relatorioPerfilTumoral = {
    cpnpc: {
      nome: 'CPNPC / NSCLC',
      contexto: 'Em câncer de pulmão não pequenas células, a simulação prioriza o equilíbrio entre imunoterapia, quimioterapia, terapia alvo e biomarcadores como PD-L1, EGFR, NLR, LDH e ctDNA.',
      foco: 'Validar se a combinação favorece controle tumoral sem elevar toxicidade pulmonar, hepática ou hematológica.',
      monitoramento: ['PD-L1 e perfil molecular quando disponíveis', 'NLR, LDH e PCR como tendência inflamatória', 'Hemograma, ALT, AST e sintomas respiratórios', 'Confirmação iRECIST quando houver progressão radiológica duvidosa'],
    },
    melanoma: {
      nome: 'Melanoma',
      contexto: 'Em melanoma, o relatório diferencia estratégias de checkpoint imune e terapia alvo BRAF/MEK, considerando LDH, TMB, BRAF V600, ECOG e sinais de toxicidade imune.',
      foco: 'Comparar resposta rápida por alvo molecular com resposta imune mais sustentada, mantendo vigilância para eventos autoimunes.',
      monitoramento: ['BRAF V600 quando houver terapia alvo', 'LDH e volume tumoral como tendência de carga de doença', 'ECOG, fadiga, pele, diarreia e enzimas hepáticas', 'Reavaliação de pseudoprogressão quando a clínica permanece estável'],
    },
    renal: {
      nome: 'Carcinoma renal',
      contexto: 'Em carcinoma renal, a simulação avalia combinações de imunoterapia e inibidores de tirosina quinase, com atenção especial à função renal, hipertensão, PCR e toxicidade gastrointestinal.',
      foco: 'Estimar a janela terapêutica entre resposta tumoral, toxicidade renal/metabólica e tolerância ao protocolo.',
      monitoramento: ['Creatinina, ureia e pressão arterial', 'PCR, LDH e sintomas sistêmicos', 'Diarreia, fadiga, lipase e função hepática', 'Ajuste de dose quando toxicidade ultrapassa o baseline individual'],
    },
    todos: {
      nome: 'Perfil oncológico',
      contexto: 'A simulação usa um perfil oncológico geral quando o diagnóstico não permite classificação automática.',
      foco: 'Combinar resposta esperada, risco de toxicidade e necessidade de novos exames antes da decisão.',
      monitoramento: ['NLR, LDH e PCR', 'ALT, AST, lipase e hemograma', 'Sintomas diários e ECOG', 'Reavaliação de imagem quando houver divergência clínico-radiológica'],
    },
  };

  const rotuloRisco: Record<string, string> = {
    baixo: 'Baixo',
    medio: 'Médio',
    alto: 'Alto',
  };

  const dadosRelatorio: DadosRelatorio = useMemo(() => {
    const relatorio = relatorioPerfilTumoral[summary.perfilTumoral as keyof typeof relatorioPerfilTumoral] || relatorioPerfilTumoral.todos;
    const razaoBeneficioRisco = summary.toxicidade > 0 ? Number((summary.beneficio / summary.toxicidade).toFixed(2)) : null;
    const janelaTerapeutica = razaoBeneficioRisco == null
      ? 'Aguardando simulação.'
      : razaoBeneficioRisco > 1.2
        ? `Razão ${razaoBeneficioRisco}: benefício claramente favorável.`
        : razaoBeneficioRisco >= 0.8
          ? `Razão ${razaoBeneficioRisco}: equilíbrio incerto, com monitoramento rigoroso necessário.`
          : `Razão ${razaoBeneficioRisco}: risco supera benefício estimado; considerar alternativa.`;
    const agora = new Date();
    const dataAtual = agora.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const usuario = getUsuarioSessao();
    const bsaCalculado = asNumber(digitalTwin?.parameters?.BSA?.value ?? paciente.bsa);
    const crclCalculado = asNumber(digitalTwin?.parameters?.CrCl?.value);
    const codigoAutenticidade = hashRelatorio([
      paciente.id,
      dataAtual,
      summary.beneficio,
      summary.toxicidade,
      appliedTreatments.map((item) => item.id).join('|'),
    ].join('|'));
    return {
      titulo: `Ensaio In Silico - ${relatorio.nome}`,
      dataGeracao: dataAtual,
      paciente: {
        nome: paciente.nomeCompleto,
        id: `#${paciente.id}`,
        diagnostico: paciente.diagnostico,
        estagio: paciente.estagio,
        protocoloAtual: paciente.protocolo,
        scoreRisco: paciente.scoreRisco,
        idade: paciente.idade,
        cpf: paciente.cpf,
        dataDiagnostico: paciente.dataDiagnostico,
        intencaoTerapeutica: paciente.intencaoTerapeutica,
        linhaTratamento: paciente.linhaTratamento,
        bsa: bsaCalculado,
        crcl: crclCalculado,
      },
      contextoOncologico: {
        descricao: relatorio.contexto,
        objetivo: relatorio.foco,
        resumoSimulacao: 'A simulação integra sinais clínicos, biomarcadores e o histórico recente para estimar uma resposta individualizada. O objetivo não é substituir o protocolo institucional, mas organizar hipóteses de benefício, toxicidade e necessidade de confirmação.',
        respostaClinicaEstimada: summary.chanceResposta,
        toxicidadeEstimada: summary.toxicidade,
        riscoInteracao: summary.interacao,
      },
      itensAplicados: appliedTreatments.map(item => ({
        item: item.nome,
        categoria: item.categoria,
        risco: rotuloRisco[item.risco],
        biomarcadores: item.biomarcadores.join(', '),
      })),
      racionalTratamentos: {
        tipoTerapia: appliedTreatments.some(item => item.descricao.includes('Anti-') || item.nome.includes('mabe') || item.nome.includes('lumabe') || item.nome.includes('zumabe')) ? 'Imunoterapia aplicada' : 'Tratamentos aplicados',
        objetivo: 'Ampliar resposta imune antitumoral, com vigilância para toxicidade autoimune.',
        detalhes: appliedTreatments.map(item => ({
          nome: item.nome,
          indicacao: item.indicacao,
          tempoEfeito: item.tempoEfeito,
          indicacaoSimulada: item.indicacao,
        })),
      },
      interpretacaoMecanistica: {
        analise: summary.chanceResposta >= 72
          ? `Paciente com ${relatorio.nome.toLowerCase()} apresenta tendência de resposta favorável, desde que biomarcadores e sintomas permaneçam sob monitoramento.`
          : summary.chanceResposta >= 50
          ? `Tendência de melhora moderada para ${relatorio.nome.toLowerCase()}, com necessidade de revisar NLR, LDH e sinais de toxicidade antes do próximo ciclo.`
          : 'Resposta clínica incerta. O modelo sugere cautela, atualização de exames e reavaliação antes de intensificar a conduta.',
        curvaDias: 'A curva de 90 dias sugere uma tendência relativa de carga tumoral, não uma predição absoluta. Alterações em sintomas, novos exames ou variação laboratorial devem recalibrar o Onconexo antes de consolidar uma decisão.',
      },
      seguranca: {
        nivelInteracao: summary.interacao,
        descricaoInteracao: summary.interacao === 'Alta'
          ? 'Interação alta simulada. Recomenda-se revisar dose, sequenciamento e critério de suspensão.'
          : summary.interacao === 'Moderada'
          ? 'Interação moderada simulada. O protocolo pode ser plausível, mas exige monitoramento de laboratório e sintomas antes do próximo ciclo.'
          : 'Interação baixa simulada. Não foram identificadas incompatibilidades críticas no modelo, mantendo necessidade de validação clínica.',
        alertaMonitoramento: summary.alerta,
        resumoToxicidade: `O risco de toxicidade foi estimado em ${summary.toxicidade}%, com interação ${summary.interacao.toLowerCase()}. Esse valor combina risco basal do paciente, número de tratamentos aplicados, terapias de maior risco e possível sobreposição imunológica.`,
      },
      biomarcadores: {
        itens: [...relatorio.monitoramento],
        raciocinoEspecifico: `Para ${relatorio.nome}, o raciocínio combina imunoterapia, quimioterapia e terapias alvo conforme biomarcadores como PD-L1, EGFR, NLR, LDH e ctDNA.`,
        alertaProgressao: 'Quando houver piora radiológica sem deterioração proporcional dos biomarcadores, a simulação recomenda cautela antes de classificar progressão como falha definitiva.',
        leituraModelo: 'A leitura do modelo deve considerar sintomas respiratórios, hemograma, função hepática e sinais de pneumonite ou toxicidade sistêmica.',
      },
      recomendacao: {
        condutaImediata: summary.recomendacao,
        notaDivergencia: 'Se houver divergência entre imagem e estabilidade clínica, o relatório recomenda considerar reavaliação seriada e confirmação de progressão antes de suspender uma terapia potencialmente eficaz, especialmente em contexto de imunoterapia.',
      },
      simulacaoClinica: {
        modelo: 'EDO tumor-imune com pseudoprogressao (T, M, I; V=T+M) + Filtro de Kalman Estendido + Monte Carlo (1.000 trajetorias)',
        confiancaModelo: summary.confiancaModelo,
        parametrosIndividualizados: summary.parametrosIndividualizados || [],
        parametrosEstimados: summary.parametrosEstimados || [],
        beneficio: summary.beneficio,
        toxicidade: summary.toxicidade,
        orrLiteratura: summary.orrLiteratura,
        pfsMedianoMeses: summary.pfsMedianoMeses,
        osMedianoMeses: summary.osMedianoMeses,
        janelaTerapeutica,
        projecao90d: summary.tumor90dValores?.map((item) => ({
          label: item.label,
          volume: item.volume,
          deltaPercent: item.deltaPercent,
        })) || [],
        comparativo90d: summary.comparativo90d,
        orgaosRisco: summary.orgaosRisco || [],
        monitoramento: summary.monitoramento || [],
        narrativaClinica: summary.narrativaIa || summary.previsao,
        pseudoprogressao: {
          indice: summary.pseudoProgressionIndex ?? null,
          classificacao: summary.pseudoProgressionClassification || 'Padrão indeterminado',
          confianca: summary.pseudoProgressionConfidence || 'não informada',
          justificativa: summary.pseudoProgressionJustification || 'Avaliação de pseudoprogressao ainda não disponível para esta simulação.',
          volumeTumoralViavel: summary.viableTumorVolume90d ?? null,
          volumeInflamatorio: summary.inflammatoryVolume90d ?? null,
          volumeObservado: summary.observedVolume90d ?? null,
          deltas: {
            tumorViavel: summary.pseudoProgressionDeltas?.viableTumorPercent ?? null,
            inflamatorio: summary.pseudoProgressionDeltas?.inflammatoryPercent ?? null,
            observado: summary.pseudoProgressionDeltas?.observedPercent ?? null,
            ctDna: summary.pseudoProgressionDeltas?.ctDnaPercent ?? null,
          },
        },
      },
      limitesModelo: 'Este relatório é uma simulação computacional de apoio à decisão. Não substitui julgamento médico, revisão por equipe assistencial, protocolos institucionais, bula, diretrizes locais ou avaliação individual completa. Todas as interpretações devem ser validadas pelo oncologista responsável antes de qualquer decisão terapêutica.',
      paginaAtual: 1,
      totalPaginas: 7,
      baseConceitual: 'Motor: EDO + Filtro de Kalman Estendido + Monte Carlo. Linguagem de apoio à decisão, sem substituir avaliação clínica.',
      assinatura: {
        medicoNome: usuario?.name || 'Médico responsavel',
        crm: usuario?.crm || 'CRM não informado',
        especialidade: usuario?.specialty || 'Oncologia clínica',
        instituicao: usuario?.institution || '',
        dataHoraExtenso: dataPorExtenso(agora),
        codigoAutenticidade,
      },
    };
  }, [paciente, summary, appliedTreatments, digitalTwin]);

  const tituloModal = modalClinico === 'aviso' ? 'Aviso de Segurança Clínica' : 'Revisão Clínica';
  const [relatorioVisivel, setRelatorioVisivel] = useState(false);
  const temTratamentos = appliedTreatments.length > 0;

  function handleExportarPDF() {
    exportarRelatorioParaPDF(refPDF, paciente.nomeCompleto);
  }

  async function executarSimulacaoReal(tratamentos: SimulationTreatment[], mensagemSucesso: string) {
    setRecalculating(true);
    setErroSimulacao('');
    try {
      const row = await runPatientSimulation(paciente.id, {
        treatmentCodes: tratamentos.map((item) => item.id),
        n: 1000,
        horizonDays: 168,
        stepHours: 12,
      });
      setLatestSimulation(row);
      const twin = await getPatientDigitalTwin(paciente.id);
      setDigitalTwin(twin);
      setMessage(mensagemSucesso);
    } catch (error) {
      const messageText = error instanceof Error ? error.message : 'Não foi possível recalcular o Onconexo.';
      setErroSimulacao(messageText);
      setMessage(messageText);
    } finally {
      setRecalculating(false);
    }
  }

  function applyTreatment(treatment: SimulationTreatment) {
    if (appliedTreatments.some((item) => item.id === treatment.id)) {
      setMessage(`${treatment.nome} já está aplicado nesta simulação.`);
      return;
    }
    const conflict = treatmentConflictReason(appliedTreatments, treatment);
    if (conflict) {
      setErroSimulacao(conflict);
      setMessage(conflict);
      return;
    }
    setErroSimulacao('');
    const next = [...appliedTreatments, treatment];
    setAppliedTreatments(next);
    setMessage(`${next.length} tratamento(s) prontos para simulação. Clique em Executar e salvar simulação para calcular EDO, Monte Carlo e Llama.`);
  }

  /* Captura o evento de soltar (drop) sobre o boneco.
     Lê o ID do tratamento que foi arrastado via dataTransfer
     e chama applyTreatment se encontrar o item correspondente. */
  function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    const treatmentId = event.dataTransfer.getData('application/gemeo-treatment');
    const treatment = tratamentosDisponiveis.find((item) => item.id === treatmentId);
    setIsDragOver(false);
    if (treatment) applyTreatment(treatment);
  }

  /* Simula um "recálculo manual" — exibe o estado de loading por 520ms
     antes de atualizar a mensagem. O buildSummary já é reativo, então
     o recálculo visual é apenas estético. */
  function handleRecalculate() {
    if (!appliedTreatments.length || recalculating) return;
    void executarSimulacaoReal(appliedTreatments, 'Simulação executada e salva no backend com narrativa Llama local.');
  }

  /* Remove um tratamento individual da simulação pelo ID.
     O summary é recalculado automaticamente pelo useMemo. */
  function removeTreatment(idToRemove: string) {
    const itemRemovido = appliedTreatments.find((item) => item.id === idToRemove);
    const next = appliedTreatments.filter((item) => item.id !== idToRemove);
    setAppliedTreatments(next);
    setMessage(itemRemovido
      ? `${itemRemovido.nome} removido. Execute a simulação para recalcular o protocolo atualizado.`
      : 'Tratamento removido. Execute a simulação para recalcular.');
  }

  return (
    <MainLayout withSidebar>
      <div className="pagina-ensaio">
        <IndicadorConfiancaSimulacao gate={gateSimulacao} />
        {erroSimulacao ? (
          <div className="ensaio-alerta-backend" role="alert">{erroSimulacao}</div>
        ) : null}

        {/* Grade principal — 3 colunas ocupam todo o espaço restante */}
        <section className="ensaio-carcaca">
          <div className="ensaio-coluna-esquerda">
            <SimulationToolbox
              treatments={tratamentosDisponiveis}
              appliedIds={appliedIds}
              onApply={applyTreatment}
              perfilLabel={getCancerLabel(perfilTumoral)}
            />
            <SimulationActions
              temTratamentos={temTratamentos}
              recalculando={recalculating}
              relatorioVisivel={relatorioVisivel}
              simulacaoPendente={simulacaoPendente}
              ultimaSimulacaoSalvaEm={ultimaSimulacaoSalvaEm}
              onRecalculate={handleRecalculate}
              onAlternarRelatorio={() => setRelatorioVisivel((atual) => !atual)}
              onExportarPdf={handleExportarPDF}
            />
          </div>

          <VirtualPatient
            paciente={paciente}
            digitalTwin={digitalTwin}
            summary={summary}
            appliedTreatments={appliedTreatments}
            isDragOver={isDragOver}
            message={message}
            pending={simulacaoPendente}
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            onRemove={removeTreatment}
            onClear={() => {
              setAppliedTreatments([]);
              setMessage('Simulacao limpa. Arraste novos tratamentos para recomecar.');
            }}
          />

          <SimulationResults
            paciente={paciente}
            appliedTreatments={appliedTreatments}
            summary={summary}
            relatorioVisivel={relatorioVisivel}
            onRelatorioVisivelChange={setRelatorioVisivel}
            onExportarPDF={handleExportarPDF}
            modalClinico={modalClinico}
            setModalClinico={setModalClinico}
            processing={recalculating}
            simulationPending={simulacaoPendente}
          />
        </section>

        {/* Modal de informações clínicas — aparece ao clicar nos botões da barra */}
        {modalClinico && (
          <div
            className="ensaio-modal-overlay"
            onClick={() => setModalClinico(null)}
          >
            <div
              className="ensaio-modal-painel"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="ensaio-modal-cabecalho">
                <strong>{tituloModal}</strong>
                <button
                  className="ensaio-modal-fechar"
                  onClick={() => setModalClinico(null)}
                  aria-label="Fechar"
                >
                  ✕
                </button>
              </div>
              <div className="ensaio-modal-corpo">
                {modalClinico === 'aviso' && (
                  <ClinicalSafetyNotice defaultOpen={true} />
                )}
                {modalClinico === 'revisao' && (
                  <ClinicalReviewPanel paciente={paciente} defaultOpen={true} />
                )}
              </div>
            </div>
          </div>
        )}
      </div>
      <RelatorioPDFTemplate ref={refPDF} dados={dadosRelatorio} />
    </MainLayout>
  );
}


