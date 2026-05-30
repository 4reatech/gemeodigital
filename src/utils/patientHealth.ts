import type { DocumentoPacienteApi, BiomarkerSnapshot } from './api';
import type { MetricaClinica, StatusPaciente } from '../types/paciente';

export type StatusSaudeClinico =
  | 'estavel'
  | 'monitoramento'
  | 'risco-biologico'
  | 'critico'
  | 'sem-dados';

export type SaudePacienteCalculada = {
  status: StatusSaudeClinico;
  statusBadge: StatusPaciente | 'monitoramento' | 'risco-biologico' | 'sem-dados';
  rotulo: string;
  resumo: string;
  metricas: MetricaClinica[];
  temDadosSuficientes: boolean;
};

type BiomarcadorDocumento = Record<string, unknown> & { documento: DocumentoPacienteApi };

function numeroDeBiomarcador(valor: unknown) {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  const texto = String(valor ?? '').replace(/\./g, '').replace(',', '.');
  const n = Number(texto.match(/-?\d+(\.\d+)?/)?.[0] ?? NaN);
  return Number.isFinite(n) ? n : null;
}

function buscarBiomarcadorDocumento(documentos: DocumentoPacienteApi[], nomes: string[]): BiomarcadorDocumento | null {
  const alvos = nomes.map((n) => n.toLowerCase());
  for (const doc of documentos) {
    for (const item of doc.extracted_biomarkers || []) {
      const nome = String(item.nome || item.name || '').toLowerCase();
      if (alvos.some((a) => nome.includes(a) || a.includes(nome))) {
        return { ...item, documento: doc };
      }
    }
  }
  return null;
}

function metricasDeDocumentos(documentos: DocumentoPacienteApi[]): MetricaClinica[] {
  const defs = [
    { nomes: ['hemoglobina', 'hb'], referencia: '12,0 - 16,0 g/dL', unidade: 'g/dL' },
    { nomes: ['leucócitos', 'leucocitos', 'wbc'], referencia: '4.000 - 11.000 /mm³', unidade: '/mm³' },
    { nomes: ['linfócitos', 'linfocitos'], referencia: '> 1.000 /mm³', unidade: '/mm³' },
    { nomes: ['plaquetas'], referencia: '150.000 - 450.000 /mm³', unidade: '/mm³' },
    { nomes: ['neutrófilos', 'neutrofilos'], referencia: '> 1.500 /mm³', unidade: '/mm³' },
    { nomes: ['ldh'], referencia: '< 250 U/L', unidade: 'U/L' },
  ];

  return defs.flatMap((def) => {
    const item = buscarBiomarcadorDocumento(documentos, def.nomes);
    if (!item) return [];
    const valor = String(item.valor ?? item.value ?? '-');
    const unidade = String(item.unidade || item.unit || def.unidade);
    const numero = numeroDeBiomarcador(valor);
    let status: StatusPaciente = 'estavel';
    if (def.nomes[0].includes('linf')) {
      if (numero !== null && numero < 1000) status = 'critico';
      else if (numero !== null && numero < 1500) status = 'atencao';
    }
    if (def.nomes[0].includes('ldh') && numero !== null && numero > 250) status = 'atencao';
    return [{
      nome: String(item.nome || item.name),
      valor,
      unidade,
      referencia: String(item.referencia || item.reference || def.referencia),
      tendencia: 'estavel' as const,
      status,
    }];
  });
}

function metricasDeSnapshot(snapshot: BiomarkerSnapshot | null): MetricaClinica[] {
  if (!snapshot) return [];
  const nlr = Number(snapshot.nlr);
  const delta = Number(snapshot.delta_nlr);
  const siri = Number(snapshot.siri);
  const zScores = (typeof snapshot.z_scores === 'object' ? snapshot.z_scores : {}) as Record<string, number>;
  const zMax = Math.max(...Object.values(zScores).map((z) => Math.abs(Number(z) || 0)), 0);

  const metricStatus = (valor: number, limite: number, critico: number, invertido = false) => {
    if (!Number.isFinite(valor)) return 'estavel' as StatusPaciente;
    if (invertido) {
      if (valor < critico) return 'critico';
      if (valor < limite) return 'atencao';
      return 'estavel';
    }
    if (valor >= critico) return 'critico';
    if (valor >= limite) return 'atencao';
    return 'estavel';
  };

  return [
    {
      nome: 'NLR',
      valor: Number.isFinite(nlr) ? nlr.toFixed(2) : '-',
      referencia: '< 3,0',
      tendencia: (delta ?? 0) > 5 ? 'subindo' : 'estavel',
      status: metricStatus(nlr, 3, 5),
    },
    {
      nome: 'SIRI',
      valor: Number.isFinite(siri) ? siri.toFixed(2) : '-',
      referencia: 'Índice composto (maior é melhor)',
      tendencia: 'estavel',
      status: metricStatus(siri, 0.25, 0.1, true),
    },
    {
      nome: 'Z-Score adaptativo',
      valor: zMax ? zMax.toFixed(2) : '-',
      referencia: '|Z| < 2,5',
      tendencia: zMax >= 2.5 ? 'subindo' : 'estavel',
      status: zMax >= 3.5 ? 'critico' : zMax >= 2.5 ? 'atencao' : 'estavel',
    },
    {
      nome: 'Delta NLR',
      valor: Number.isFinite(delta) ? `${delta.toFixed(1)}%` : '-',
      referencia: '< +15%',
      tendencia: (delta ?? 0) > 0 ? 'subindo' : 'descendo',
      status: metricStatus(Math.abs(delta), 15, 35),
    },
  ];
}

export function calcularSaudePaciente(
  snapshot: BiomarkerSnapshot | null,
  documentos: DocumentoPacienteApi[],
): SaudePacienteCalculada {
  const docsProcessados = documentos.filter((d) => d.processing_status === 'processed');
  const metricasLab = metricasDeDocumentos(docsProcessados);
  const metricasMotor = metricasDeSnapshot(snapshot);
  const metricas = metricasMotor.length ? [...metricasMotor, ...metricasLab.filter((m) => !metricasMotor.some((x) => x.nome === m.nome))] : metricasLab;

  const temNeutrofilos = buscarBiomarcadorDocumento(docsProcessados, ['neutrófilos', 'neutrofilos']);
  const temLinfocitos = buscarBiomarcadorDocumento(docsProcessados, ['linfócitos', 'linfocitos']);
  const temSnapshot = Boolean(snapshot?.nlr != null);
  const temHemograma = metricasLab.some((m) => /hemoglobina|leuc|linf|plaq/i.test(m.nome));

  if (!temSnapshot && !(temNeutrofilos && temLinfocitos) && !temHemograma) {
    return {
      status: 'sem-dados',
      statusBadge: 'sem-dados',
      rotulo: 'Sem dados suficientes',
      resumo: 'Nenhum exame digitalizado com biomarcadores calculáveis. Faça upload de um hemograma ou laudo laboratorial.',
      metricas: [],
      temDadosSuficientes: false,
    };
  }

  const level = snapshot?.overall_alert_level ?? snapshot?.nlr_alert_level ?? 0;
  const zScores = (typeof snapshot?.z_scores === 'object' ? snapshot?.z_scores : {}) as Record<string, number>;
  const zMax = Math.max(...Object.values(zScores).map((z) => Math.abs(Number(z) || 0)), 0);

  let status: StatusSaudeClinico = 'estavel';
  if (level >= 3 || zMax >= 3.5 || Number(snapshot?.nlr) > 5) {
    status = 'critico';
  } else if (level >= 2 || zMax >= 2.5) {
    status = 'risco-biologico';
  } else if (level >= 1 || zMax >= 1.5 || Number(snapshot?.nlr) > 3) {
    status = 'monitoramento';
  }

  const rotulos: Record<StatusSaudeClinico, string> = {
    estavel: 'Estável',
    monitoramento: 'Em monitoramento',
    'risco-biologico': 'Risco biológico',
    critico: 'Emergência crítica',
    'sem-dados': 'Sem dados suficientes',
  };

  const resumos: Record<StatusSaudeClinico, string> = {
    estavel: 'Biomarcadores dentro do perfil esperado. Sem alerta crítico ativo.',
    monitoramento: 'Alteração isolada ou tendência a monitorar (NLR, Z-Score ou delta).',
    'risco-biologico': 'Múltiplos sinais biológicos em confluência — revisão clínica prioritária.',
    critico: 'NLR elevado, Z-Score crítico ou projeção de falência — intervenção urgente.',
    'sem-dados': 'Aguardando exames digitalizados.',
  };

  const badgeMap: Record<StatusSaudeClinico, SaudePacienteCalculada['statusBadge']> = {
    estavel: 'estavel',
    monitoramento: 'monitoramento',
    'risco-biologico': 'risco-biologico',
    critico: 'critico',
    'sem-dados': 'sem-dados',
  };

  return {
    status,
    statusBadge: badgeMap[status],
    rotulo: rotulos[status],
    resumo: resumos[status],
    metricas,
    temDadosSuficientes: true,
  };
}

export function resumoDocumentoCard(documento: DocumentoPacienteApi) {
  const tipo = (documento.structured_data as { tipo_exame?: string } | null)?.tipo_exame || documento.document_type;
  const biomarcadores = (documento.extracted_biomarkers || []).slice(0, 3)
    .map((b) => `${b.nome}: ${b.valor}${b.unidade ? ` ${b.unidade}` : ''}`)
    .join(' · ');
  const alertas = (documento.critical_findings || []).filter((a) => {
    const crit = String(a.criticidade || a.criticality || '');
    return crit === 'critico' || crit === 'atencao';
  }).length;
  return { tipo, biomarcadores, alertas };
}
