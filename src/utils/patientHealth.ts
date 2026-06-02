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

type RiscoDocumentoCalculado = {
  nivel: 0 | 1 | 2 | 3;
  rotulo: string;
  resumo: string;
  recomendacao?: string;
  documento: DocumentoPacienteApi;
};

function parseStructuredData(documento: DocumentoPacienteApi): Record<string, unknown> {
  const bruto = documento.structured_data;
  if (!bruto) return {};
  if (typeof bruto === 'string') {
    try {
      return JSON.parse(bruto) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return bruto;
}

function normalizarNome(valor: unknown) {
  return String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function numeroDeBiomarcador(valor: unknown) {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : null;
  const bruto = String(valor ?? '').trim();
  const encontrado = bruto.match(/-?\d[\d.,]*/)?.[0];
  if (!encontrado) return null;

  let texto = encontrado;
  if (texto.includes(',') && texto.includes('.')) {
    texto = texto.lastIndexOf(',') > texto.lastIndexOf('.')
      ? texto.replace(/\./g, '').replace(',', '.')
      : texto.replace(/,/g, '');
  } else if (texto.includes(',')) {
    texto = texto.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d{1,3}(?:\.\d{3})+$/.test(texto)) {
    texto = texto.replace(/\./g, '');
  }

  const n = Number(texto);
  return Number.isFinite(n) ? n : null;
}

function ehPercentual(item: Record<string, unknown>) {
  return String(`${item.unidade || item.unit || ''} ${item.valor || item.value || ''}`).includes('%')
    || String(item.tipo_valor || item.value_type || '').toLowerCase() === 'percentual';
}

function ehAbsoluto(item: Record<string, unknown>) {
  const nome = normalizarNome(item.nome || item.name);
  const unidade = normalizarNome(item.unidade || item.unit);
  const numero = numeroDeBiomarcador(item.valor ?? item.value);
  const tipoValor = normalizarNome(item.tipo_valor || item.value_type);
  return tipoValor === 'absoluto' || nome.includes('abs') || unidade.includes('/mm') || unidade.includes('mm3') || unidade.includes('10^') || Boolean(numero && numero > 100);
}

function documentoConfirmado(documento: DocumentoPacienteApi) {
  const structuredData = parseStructuredData(documento);
  const review = structuredData.clinical_review || structuredData.revisao_clinica;
  if (review && typeof review === 'object' && (review as Record<string, unknown>).confirmed === true) return true;
  return documento.processing_status !== 'processed' ? false : documento.review_status === 'confirmed';
}

function statusDeBiomarcador(item: Record<string, unknown>, fallback: StatusPaciente = 'estavel'): StatusPaciente {
  const status = String(item.status || '').toUpperCase();
  const criticidade = String(item.criticidade || item.criticality || '').toLowerCase();
  if (status === 'ABAIXO' || status === 'ACIMA') return criticidade === 'critico' ? 'critico' : 'atencao';
  if (criticidade === 'critico') return 'critico';
  if (criticidade === 'atencao') return 'atencao';
  return fallback;
}

function buscarBiomarcadorDocumento(
  documentos: DocumentoPacienteApi[],
  nomes: string[],
  opcoes: { preferirAbsoluto?: boolean } = {},
): BiomarcadorDocumento | null {
  const alvos = nomes.map(normalizarNome);
  const candidatos: Array<{ item: BiomarcadorDocumento; score: number }> = [];

  for (const doc of documentos.filter(documentoConfirmado)) {
    for (const item of doc.extracted_biomarkers || []) {
      const nome = normalizarNome(item.nome || item.name);
      if (!nome) continue;
      if (!alvos.some((alvo) => nome.includes(alvo) || alvo.includes(nome))) continue;

      const absoluto = ehAbsoluto(item);
      const percentual = ehPercentual(item);
      let score = 1;
      if (alvos.some((alvo) => nome === alvo)) score += 2;
      if (absoluto) score += 3;
      if (percentual) score -= 2;
      candidatos.push({ item: { ...item, documento: doc }, score });
    }
  }

  if (!candidatos.length) return null;
  candidatos.sort((a, b) => b.score - a.score);
  if (opcoes.preferirAbsoluto) {
    return candidatos.find(({ item }) => ehAbsoluto(item) && !ehPercentual(item))?.item || null;
  }
  return candidatos[0].item;
}

function riscoDoDocumento(documento: DocumentoPacienteApi): RiscoDocumentoCalculado | null {
  const structuredData = parseStructuredData(documento);
  const rawRisco = structuredData.risco_clinico || structuredData.riscoClinico;
  const risco = rawRisco && typeof rawRisco === 'object' ? rawRisco as Record<string, unknown> : {};
  const achados = [
    ...(Array.isArray(documento.critical_findings) ? documento.critical_findings : []),
    ...(Array.isArray(structuredData.achados_criticos) ? structuredData.achados_criticos : []),
  ];

  let nivel = Number(risco.nivel ?? 0);
  if (!Number.isFinite(nivel) || nivel < 0) nivel = 0;

  if (!nivel && achados.length) {
    const criticos = achados.filter((achado) => String((achado as Record<string, unknown>).criticidade || '').toLowerCase() === 'critico').length;
    const atencao = achados.filter((achado) => String((achado as Record<string, unknown>).criticidade || '').toLowerCase() === 'atencao').length;
    if (criticos >= 2) nivel = 3;
    else if (criticos >= 1 || atencao >= 2) nivel = 2;
    else nivel = 1;
  }

  if (!nivel && !structuredData.risco_clinico && !structuredData.laudo_estruturado) return null;

  const nivelFinal = Math.max(0, Math.min(3, Math.round(nivel))) as RiscoDocumentoCalculado['nivel'];
  const rotulo = String(risco.rotulo || (nivelFinal ? `Nivel ${nivelFinal}` : 'Estavel'));
  const resumo = String(risco.resumo || documento.clinical_summary || (nivelFinal ? 'Achado relevante no laudo digitalizado.' : 'Laudo digitalizado sem alerta automatico ativo.'));

  return {
    nivel: nivelFinal,
    rotulo,
    resumo,
    recomendacao: typeof risco.recomendacao === 'string' ? risco.recomendacao : undefined,
    documento,
  };
}

function riscosDeDocumentos(documentos: DocumentoPacienteApi[]) {
  return documentos
    .filter(documentoConfirmado)
    .map(riscoDoDocumento)
    .filter((risco): risco is RiscoDocumentoCalculado => Boolean(risco))
    .sort((a, b) => b.nivel - a.nivel);
}

function statusNlr(nlr: number): StatusPaciente {
  if (nlr >= 5) return 'critico';
  if (nlr >= 3) return 'atencao';
  return 'estavel';
}

function metricasDeDocumentos(documentos: DocumentoPacienteApi[]): MetricaClinica[] {
  const documentosConfirmados = documentos.filter(documentoConfirmado);
  const defs: Array<{ nomes: string[]; referencia: string; unidade: string; preferirAbsoluto?: boolean }> = [
    { nomes: ['hemoglobina', 'hb'], referencia: '12,0 - 16,0 g/dL', unidade: 'g/dL' },
    { nomes: ['leucocitos', 'wbc'], referencia: '4.000 - 11.000 /mm3', unidade: '/mm3' },
    { nomes: ['linfocitos (abs.)', 'linfocitos'], referencia: '> 1.000 /mm3', unidade: '/mm3', preferirAbsoluto: true },
    { nomes: ['plaquetas'], referencia: '150.000 - 450.000 /mm3', unidade: '/mm3' },
    { nomes: ['neutrofilos (abs.)', 'neutrofilos'], referencia: '> 1.500 /mm3', unidade: '/mm3', preferirAbsoluto: true },
    { nomes: ['ldh'], referencia: '< 250 U/L', unidade: 'U/L' },
  ];

  const metricas = defs.flatMap((def) => {
    const item = buscarBiomarcadorDocumento(documentosConfirmados, def.nomes, { preferirAbsoluto: def.preferirAbsoluto });
    if (!item) return [];
    const valor = String(item.valor ?? item.value ?? '-');
    const unidade = String(item.unidade || item.unit || def.unidade);
    const numero = numeroDeBiomarcador(valor);
    let status: StatusPaciente = 'estavel';
    const nomeDef = normalizarNome(def.nomes[0]);

    if (nomeDef.includes('linf')) {
      if (numero !== null && numero < 1000) status = 'critico';
      else if (numero !== null && numero < 1500) status = 'atencao';
    }
    if (nomeDef.includes('neutr') && numero !== null && numero < 1500) status = 'atencao';
    if (nomeDef.includes('ldh') && numero !== null && numero > 250) status = 'atencao';

    return [{
      nome: String(item.nome || item.name),
      valor,
      unidade,
      referencia: String(item.referencia || item.reference || def.referencia),
      tendencia: 'estavel' as const,
      status: statusDeBiomarcador(item, status),
    }];
  });

  const neutrofilos = buscarBiomarcadorDocumento(documentosConfirmados, ['neutrofilos (abs.)', 'neutrofilos'], { preferirAbsoluto: true });
  const linfocitos = buscarBiomarcadorDocumento(documentosConfirmados, ['linfocitos (abs.)', 'linfocitos'], { preferirAbsoluto: true });
  const neutro = numeroDeBiomarcador(neutrofilos?.valor ?? neutrofilos?.value);
  const linf = numeroDeBiomarcador(linfocitos?.valor ?? linfocitos?.value);

  if (neutro !== null && linf !== null && linf > 0) {
    const nlr = neutro / linf;
    metricas.unshift({
      nome: 'NLR',
      valor: nlr.toFixed(2),
      unidade: '',
      referencia: '< 3,0',
      tendencia: 'estavel',
      status: statusNlr(nlr),
    });
  }

  return metricas;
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
      tendencia: Number.isFinite(delta) && delta > 5 ? 'subindo' : 'estavel',
      status: metricStatus(nlr, 3, 5),
    },
    {
      nome: 'SIRI',
      valor: Number.isFinite(siri) ? siri.toFixed(2) : '-',
      referencia: 'Indice composto (maior e melhor)',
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
      tendencia: Number.isFinite(delta) ? (delta > 0 ? 'subindo' : 'descendo') : 'estavel',
      status: metricStatus(Math.abs(delta), 15, 35),
    },
  ];
}

export function calcularSaudePaciente(
  snapshot: BiomarkerSnapshot | null,
  documentos: DocumentoPacienteApi[],
): SaudePacienteCalculada {
  const docsProcessados = documentos.filter((d) => d.processing_status === 'processed');
  const riscosDocumento = riscosDeDocumentos(docsProcessados);
  const riscoPrincipal = riscosDocumento[0] || null;
  const nivelDocumento = riscosDocumento.reduce((maior, risco) => Math.max(maior, risco.nivel), 0);
  const metricasLab = metricasDeDocumentos(docsProcessados);
  const metricasMotor = metricasDeSnapshot(snapshot);
  const metricas = metricasMotor.length
    ? [...metricasMotor, ...metricasLab.filter((m) => !metricasMotor.some((x) => x.nome === m.nome))]
    : metricasLab;

  const temNeutrofilos = buscarBiomarcadorDocumento(docsProcessados, ['neutrofilos (abs.)', 'neutrofilos'], { preferirAbsoluto: true });
  const temLinfocitos = buscarBiomarcadorDocumento(docsProcessados, ['linfocitos (abs.)', 'linfocitos'], { preferirAbsoluto: true });
  const temSnapshot = Boolean(snapshot?.nlr != null);
  const temHemograma = metricasLab.some((m) => /hemoglobina|leuc|linf|plaq/i.test(m.nome));
  const temLaudoDigitalizado = riscosDocumento.length > 0;

  if (!temSnapshot && !(temNeutrofilos && temLinfocitos) && !temHemograma && !temLaudoDigitalizado) {
    return {
      status: 'sem-dados',
      statusBadge: 'sem-dados',
      rotulo: 'Sem dados suficientes',
      resumo: 'Nenhum exame digitalizado com biomarcadores calculaveis. Faca upload de um hemograma ou laudo laboratorial.',
      metricas: [],
      temDadosSuficientes: false,
    };
  }

  const level = Math.max(Number(snapshot?.overall_alert_level ?? 0), Number(snapshot?.nlr_alert_level ?? 0), nivelDocumento);
  const zScores = (typeof snapshot?.z_scores === 'object' ? snapshot?.z_scores : {}) as Record<string, number>;
  const zMax = Math.max(...Object.values(zScores).map((z) => Math.abs(Number(z) || 0)), 0);
  const nlrAtual = Number(snapshot?.nlr);
  const metricasCriticas = metricas.filter((m) => m.status === 'critico').length;
  const metricasAtencao = metricas.filter((m) => m.status === 'atencao').length;

  let status: StatusSaudeClinico = 'estavel';
  if (level >= 3 || zMax >= 3.5 || nlrAtual > 5 || metricasCriticas >= 1) {
    status = 'critico';
  } else if (level >= 2 || zMax >= 2.5 || metricasAtencao >= 2) {
    status = 'risco-biologico';
  } else if (level >= 1 || zMax >= 1.5 || nlrAtual > 3 || metricasAtencao >= 1) {
    status = 'monitoramento';
  }

  const rotulos: Record<StatusSaudeClinico, string> = {
    estavel: 'Estavel',
    monitoramento: 'Em monitoramento',
    'risco-biologico': 'Risco biologico',
    critico: 'Emergencia critica',
    'sem-dados': 'Sem dados suficientes',
  };

  const resumos: Record<StatusSaudeClinico, string> = {
    estavel: temLaudoDigitalizado ? 'Laudo digitalizado sem alerta automatico ativo.' : 'Biomarcadores dentro do perfil esperado. Sem alerta critico ativo.',
    monitoramento: 'Alteracao isolada ou tendencia a monitorar (NLR, Z-Score ou delta).',
    'risco-biologico': 'Multiplos sinais biologicos em confluencia; revisao clinica prioritaria.',
    critico: 'NLR elevado, Z-Score critico ou projecao de falencia; intervencao urgente.',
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
    rotulo: riscoPrincipal && status !== 'estavel' ? riscoPrincipal.rotulo : rotulos[status],
    resumo: riscoPrincipal && status !== 'estavel' ? riscoPrincipal.resumo : resumos[status],
    metricas,
    temDadosSuficientes: true,
  };
}

export function resumoDocumentoCard(documento: DocumentoPacienteApi) {
  const structuredData = parseStructuredData(documento);
  const tipo = (structuredData as { tipo_exame?: string } | null)?.tipo_exame || documento.document_type;
  const biomarcadores = (documento.extracted_biomarkers || []).slice(0, 3)
    .map((b) => `${b.nome}: ${b.valor}${b.unidade ? ` ${b.unidade}` : ''}`)
    .join(' | ');
  const risco = riscoDoDocumento(documento);
  const alertas = (documento.critical_findings || []).filter((a) => {
    const crit = String(a.criticidade || a.criticality || '');
    return crit === 'critico' || crit === 'atencao';
  }).length;
  return { tipo, biomarcadores, alertas: Math.max(alertas, risco?.nivel ? 1 : 0) };
}
