import type { DocumentoPacienteApi, BiomarkerSnapshot } from './api';
import type { MetricaClinica, Paciente, StatusPaciente } from '../types/paciente';

export type StatusSaudeClinico =
  | 'estavel'
  | 'monitoramento'
  | 'risco-biologico'
  | 'critico'
  | 'sem-dados';

export type TipoGrupoDocumentoClinico = 'imagem' | 'hemograma' | 'bioquimica' | 'laudo' | 'outros';

export type DocumentoClinicoResumo = {
  documento: DocumentoPacienteApi;
  grupo: TipoGrupoDocumentoClinico;
  grupoTitulo: string;
  marcador: string;
  tipo: string;
  dataRealizacao: Date;
  dataRealizacaoLabel: string;
  dataOrigem: 'exame' | 'texto' | 'upload';
  resumoValores: string;
  alertas: number;
  alertaClasse: 'sem-alerta' | 'atencao' | 'risco';
  alertaRotulo: string;
  maisRecente: boolean;
};

export type GrupoDocumentoClinico = {
  id: TipoGrupoDocumentoClinico;
  titulo: string;
  marcador: string;
  descricao: string;
  documentos: DocumentoClinicoResumo[];
  total: number;
};

export type PontoSerieDocumento = {
  data: string;
  valor: number;
  valorTexto: string;
  unidade: string;
  documento: DocumentoPacienteApi;
};

export type SaudePacienteCalculada = {
  status: StatusSaudeClinico;
  statusBadge: StatusPaciente | 'monitoramento' | 'risco-biologico' | 'sem-dados';
  rotulo: string;
  resumo: string;
  metricas: MetricaClinica[];
  completude: string[];
  rastreabilidade: string[];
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

const GRUPOS: Array<Omit<GrupoDocumentoClinico, 'documentos' | 'total'>> = [
  { id: 'imagem', titulo: 'Tomografia / Imagem', marcador: 'TC', descricao: 'Imagem, tomografia, PET-CT, ressonancia e dados RECIST.' },
  { id: 'hemograma', titulo: 'Hemograma completo', marcador: 'HE', descricao: 'Fonte principal de NLR, Delta NLR e séries hematológicas.' },
  { id: 'bioquimica', titulo: 'Painel laboratorial / Bioquimica', marcador: 'LB', descricao: 'LDH, IAMT, enzimas, função renal e toxicidade.' },
  { id: 'laudo', titulo: 'Laudo médico', marcador: 'LM', descricao: 'Laudos clínicos, moleculares, anatomopatológicos e mistos.' },
  { id: 'outros', titulo: 'Outros', marcador: 'OT', descricao: 'Documentos ainda sem classificação clínica automática.' },
];

const PRIORIDADE_RESUMO: Record<TipoGrupoDocumentoClinico, string[]> = {
  imagem: ['recist', 'volume', 'diametro', 'lesão', 'nodulo', 'metastase', 'tumor'],
  hemograma: ['nlr', 'hemoglobina', 'neutrofilos', 'linfocitos', 'plaquetas', 'leucocitos'],
  bioquimica: ['ldh', 'pcr', 'ast', 'tgo', 'alt', 'tgp', 'bilirrubina', 'creatinina', 'ureia', 'lipase', 'amilase'],
  laudo: ['pd-l1', 'pdl1', 'ctdna', 'tmb', 'egfr', 'alk', 'ros1', 'kras', 'braf', 'her2', 'brca'],
  outros: [],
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

function asArrayRecords(value: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(value)) return value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object');
  if (typeof value === 'string') {
    try {
      return asArrayRecords(JSON.parse(value));
    } catch {
      return [];
    }
  }
  return [];
}

function normalizarNome(valor: unknown) {
  return String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function chaveClinica(valor: unknown) {
  return normalizarNome(valor).replace(/[^a-z0-9]/g, '');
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

  const numero = Number(texto);
  return Number.isFinite(numero) ? numero : null;
}

function formatarNumero(valor: number, casas = 2) {
  return valor.toLocaleString('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

function formatarData(data: Date) {
  return data.toLocaleDateString('pt-BR');
}

function parseDateValue(value: unknown): Date | null {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  const texto = String(value).trim();
  if (!texto) return null;

  const iso = texto.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    const data = new Date(`${iso[1]}-${iso[2]}-${iso[3]}T00:00:00`);
    return Number.isNaN(data.getTime()) ? null : data;
  }

  const br = texto.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/);
  if (br) {
    const ano = br[3].length === 2 ? `20${br[3]}` : br[3];
    const data = new Date(`${ano}-${br[2].padStart(2, '0')}-${br[1].padStart(2, '0')}T00:00:00`);
    return Number.isNaN(data.getTime()) ? null : data;
  }

  const data = new Date(texto);
  return Number.isNaN(data.getTime()) ? null : data;
}

function dataEmObjeto(objeto: Record<string, unknown>): Date | null {
  const chaves = [
    'data_coleta',
    'dataColeta',
    'data_realizacao',
    'dataRealizacao',
    'data_exame',
    'dataExame',
    'collected_at',
    'collectedAt',
    'exam_date',
    'examDate',
  ];

  for (const chave of chaves) {
    const data = parseDateValue(objeto[chave]);
    if (data) return data;
  }

  for (const valor of Object.values(objeto)) {
    if (valor && typeof valor === 'object' && !Array.isArray(valor)) {
      const data = dataEmObjeto(valor as Record<string, unknown>);
      if (data) return data;
    }
  }

  return null;
}

function dataNoTexto(texto: string) {
  const padraoData = '(\\d{1,2}[/-]\\d{1,2}[/-]\\d{2,4}|\\d{4}-\\d{2}-\\d{2})';
  const rotulos = [
    new RegExp(`(?:data\\s*(?:do|da)?\\s*)?(?:coleta|colheita|exame|resultado|laudo|solicita(?:c|ç)[aã]o)\\s*[:\\-]?\\s*${padraoData}`, 'i'),
    new RegExp(`(?:coletado|realizado|emitido|liberado)\\s*(?:em|no dia)?\\s*[:\\-]?\\s*${padraoData}`, 'i'),
  ];

  for (const regex of rotulos) {
    const match = texto.match(regex)?.[1];
    const data = parseDateValue(match);
    if (data) return data;
  }
  return null;
}

function dataConfirmadaManualmente(structuredData: Record<string, unknown>) {
  return Boolean(structuredData.data_confirmada_medico || structuredData.entrada_manual);
}

function dataEstruturadaSuspeita(documento: DocumentoPacienteApi, data: Date, structuredData: Record<string, unknown>) {
  if (dataConfirmadaManualmente(structuredData)) return false;
  const upload = parseDateValue(documento.uploaded_at);
  if (!upload) return false;
  const diasAntesUpload = (upload.getTime() - data.getTime()) / (24 * 60 * 60 * 1000);
  return diasAntesUpload > 730;
}

function dataRealizacaoDocumento(documento: DocumentoPacienteApi) {
  const structuredData = parseStructuredData(documento);
  const porEstruturado = dataEmObjeto(structuredData);
  if (porEstruturado && !dataEstruturadaSuspeita(documento, porEstruturado, structuredData)) {
    return { data: porEstruturado, origem: 'exame' as const };
  }

  const porTexto = dataNoTexto(String(documento.extracted_text || ''));
  if (porTexto) return { data: porTexto, origem: 'texto' as const };

  return { data: new Date(documento.uploaded_at), origem: 'upload' as const };
}

function ehPercentual(item: Record<string, unknown>) {
  return String(`${item.unidade || item.unit || ''} ${item.valor || item.value || ''}`).includes('%')
    || normalizarNome(item.tipo_valor || item.value_type) === 'percentual';
}

function ehAbsoluto(item: Record<string, unknown>) {
  const nome = normalizarNome(item.nome || item.name);
  const unidade = normalizarNome(item.unidade || item.unit);
  const numero = numeroDeBiomarcador(item.valor ?? item.value);
  const tipoValor = normalizarNome(item.tipo_valor || item.value_type);
  return tipoValor === 'absoluto'
    || nome.includes('abs')
    || unidade.includes('/mm')
    || unidade.includes('mm3')
    || unidade.includes('10^')
    || Boolean(numero && numero > 100);
}

function documentoConfirmado(documento: DocumentoPacienteApi) {
  const structuredData = parseStructuredData(documento);
  const review = structuredData.clinical_review || structuredData.revisao_clinica;
  if (review && typeof review === 'object' && (review as Record<string, unknown>).confirmed === true) return true;
  return documento.processing_status !== 'processed' ? false : documento.review_status === 'confirmed';
}

function biomarcadoresDoDocumento(documento: DocumentoPacienteApi) {
  return asArrayRecords((documento as Record<string, unknown>).extracted_biomarkers);
}

function achadosDoDocumento(documento: DocumentoPacienteApi) {
  const structuredData = parseStructuredData(documento);
  return [
    ...asArrayRecords((documento as Record<string, unknown>).critical_findings),
    ...asArrayRecords(structuredData.achados_criticos),
  ];
}

function textoClassificacao(documento: DocumentoPacienteApi) {
  const structuredData = parseStructuredData(documento);
  const biomarcadores = biomarcadoresDoDocumento(documento)
    .map((item) => `${item.nome || item.name || ''} ${item.exame_nome || ''} ${item.secao_categoria || ''}`)
    .join(' ');
  return normalizarNome([
    documento.document_type,
    documento.file_name,
    documento.clinical_summary,
    documento.extracted_text,
    structuredData.tipo_exame,
    structuredData.tipoExame,
    structuredData.categoria,
    structuredData.documentType,
    structuredData.observacoes_clinicas,
    biomarcadores,
  ].filter(Boolean).join(' '));
}

export function classificarDocumentoClinico(documento: DocumentoPacienteApi): TipoGrupoDocumentoClinico {
  const texto = textoClassificacao(documento);
  const biomarcadores = biomarcadoresDoDocumento(documento).map((item) => chaveClinica(item.nome || item.name));

  const conta = (alvos: string[]) => biomarcadores.filter((nome) => alvos.some((alvo) => nome.includes(alvo))).length;

  if (
    documento.document_type === 'imagem'
    || /\b(tomografia|ressonancia|petct|pet ct|dicom|radiografia|ultrassom|ultrassonografia|recist|lesao|nodulo|metastase|volume tumoral)\b/.test(texto)
  ) return 'imagem';

  if (
    texto.includes('hemograma')
    || conta(['hemoglobina', 'leucocit', 'neutrofil', 'linfocit', 'plaqueta', 'hematocrito']) >= 2
  ) return 'hemograma';

  if (
    /\b(bioquimica|laboratorial|ldh|lactato desidrogenase|pcr|albumina|creatinina|ureia|tgo|tgp|ast|alt|bilirrubina|lipase|amilase)\b/.test(texto)
    || conta(['ldh', 'pcr', 'albumina', 'creatinina', 'ureia', 'tgo', 'tgp', 'ast', 'alt', 'bilirrubina', 'lipase', 'amilase']) >= 1
  ) return 'bioquimica';

  if (
    documento.document_type === 'laudo'
    || /\b(laudo|relatorio medico|anatomopatologico|histopatologico|imuno-histoquimica|molecular|pd-l1|pdl1|ctdna|egfr|alk|ros1|kras|braf|her2|brca|tmb)\b/.test(texto)
  ) return 'laudo';

  return 'outros';
}

function grupoConfig(id: TipoGrupoDocumentoClinico) {
  return GRUPOS.find((grupo) => grupo.id === id) || GRUPOS[GRUPOS.length - 1];
}

function biomarcadorAlterado(item: Record<string, unknown>) {
  const status = String(item.status || '').toUpperCase();
  const criticidade = String(item.criticidade || item.criticality || '').toLowerCase();
  return status === 'ABAIXO' || status === 'ACIMA' || criticidade === 'critico' || criticidade === 'atencao' || item.critico === true || item.critical === true;
}

function criticidadeDeItem(item: Record<string, unknown>) {
  if (item.critico === true || item.critical === true) return 'critico';
  return String(item.criticidade || item.criticality || '').toLowerCase();
}

function riscoDoDocumento(documento: DocumentoPacienteApi): RiscoDocumentoCalculado | null {
  const structuredData = parseStructuredData(documento);
  const rawRisco = structuredData.risco_clinico || structuredData.riscoClinico;
  const risco = rawRisco && typeof rawRisco === 'object' ? rawRisco as Record<string, unknown> : {};
  const achados = achadosDoDocumento(documento);

  let nivel = Number(risco.nivel ?? 0);
  if (!Number.isFinite(nivel) || nivel < 0) nivel = 0;

  if (!nivel && achados.length) {
    const criticos = achados.filter((achado) => criticidadeDeItem(achado) === 'critico').length;
    const atencao = achados.filter((achado) => criticidadeDeItem(achado) === 'atencao').length;
    if (criticos >= 2) nivel = 3;
    else if (criticos >= 1 || atencao >= 2) nivel = 2;
    else nivel = 1;
  }

  if (!nivel && !structuredData.risco_clinico && !structuredData.laudo_estruturado) return null;

  const nivelFinal = Math.max(0, Math.min(3, Math.round(nivel))) as RiscoDocumentoCalculado['nivel'];
  const rotulo = String(risco.rotulo || (nivelFinal ? `Nível ${nivelFinal}` : 'Estável'));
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
    .sort((a, b) => nivelPonderadoDocumento(b) - nivelPonderadoDocumento(a));
}

function idadeEmDias(data: Date) {
  const ms = Date.now() - data.getTime();
  return Math.max(0, ms / (24 * 60 * 60 * 1000));
}

function pesoTemporalDocumento(documento: DocumentoPacienteApi) {
  const { data } = dataRealizacaoDocumento(documento);
  const dias = idadeEmDias(data);
  if (dias <= 30) return 1;
  if (dias <= 60) return 0.5;
  return 0;
}

function nivelPonderadoDocumento(risco: RiscoDocumentoCalculado) {
  const peso = pesoTemporalDocumento(risco.documento);
  if (peso <= 0) return 0;
  return Math.max(0, Math.min(3, Math.ceil(risco.nivel * peso)));
}

function buscarBiomarcadorDocumento(
  documentos: DocumentoPacienteApi[],
  nomes: string[],
  opcoes: { preferirAbsoluto?: boolean } = {},
): BiomarcadorDocumento | null {
  const alvos = nomes.map(chaveClinica);
  const candidatos: Array<{ item: BiomarcadorDocumento; score: number; timestamp: number }> = [];

  for (const doc of documentos.filter(documentoConfirmado)) {
    for (const item of biomarcadoresDoDocumento(doc)) {
      const nome = chaveClinica(item.nome || item.name);
      if (!nome) continue;
      if (!alvos.some((alvo) => nome.includes(alvo) || alvo.includes(nome))) continue;

      const absoluto = ehAbsoluto(item);
      const percentual = ehPercentual(item);
      let score = 1;
      if (alvos.some((alvo) => nome === alvo)) score += 2;
      if (absoluto) score += 3;
      if (percentual) score -= 2;
      candidatos.push({
        item: { ...item, documento: doc },
        score,
        timestamp: dataRealizacaoDocumento(doc).data.getTime(),
      });
    }
  }

  const filtrados = opcoes.preferirAbsoluto
    ? candidatos.filter(({ item }) => ehAbsoluto(item) && !ehPercentual(item))
    : candidatos;

  if (!filtrados.length) return null;
  filtrados.sort((a, b) => b.timestamp - a.timestamp || b.score - a.score);
  return filtrados[0].item;
}

function valorBiomarcadorTexto(item: Record<string, unknown>) {
  const valor = String(item.valor ?? item.value ?? '-');
  const unidade = String(item.unidade || item.unit || '').trim();
  return `${valor}${unidade ? ` ${unidade}` : ''}`;
}

function nomeBiomarcador(item: Record<string, unknown>) {
  return String(item.nome || item.name || '').trim();
}

function calcularNlrDoDocumento(documento: DocumentoPacienteApi) {
  const docs = [documento];
  const neutrofilos = buscarBiomarcadorDocumento(docs, ['neutrofilos abs', 'neutrofilos'], { preferirAbsoluto: true });
  const linfocitos = buscarBiomarcadorDocumento(docs, ['linfocitos abs', 'linfocitos'], { preferirAbsoluto: true });
  const neutro = numeroDeBiomarcador(neutrofilos?.valor ?? neutrofilos?.value);
  const linf = numeroDeBiomarcador(linfocitos?.valor ?? linfocitos?.value);
  if (neutro === null || linf === null || linf <= 0) return null;
  return { nlr: neutro / linf, neutro, linf, documento };
}

function valoresDoDocumento(documento: DocumentoPacienteApi) {
  const valores = biomarcadoresDoDocumento(documento)
    .map((item) => {
      const valor = numeroDeBiomarcador(item.valor ?? item.value);
      return {
        nome: nomeBiomarcador(item),
        chave: chaveClinica(item.nome || item.name),
        valor,
        valorTexto: valorBiomarcadorTexto(item),
        unidade: String(item.unidade || item.unit || ''),
        item,
      };
    })
    .filter((item) => item.nome);

  const nlr = calcularNlrDoDocumento(documento);
  if (nlr) {
    valores.unshift({
      nome: 'NLR',
      chave: 'nlr',
      valor: nlr.nlr,
      valorTexto: formatarNumero(nlr.nlr, 2),
      unidade: '',
      item: { nome: 'NLR', valor: nlr.nlr },
    });
  }
  return valores;
}

function resumoValoresDocumento(documento: DocumentoPacienteApi, grupo: TipoGrupoDocumentoClinico) {
  const valores = valoresDoDocumento(documento);
  const prioridades = PRIORIDADE_RESUMO[grupo].map(chaveClinica);
  const usados = new Set<string>();
  const escolhidos: string[] = [];

  for (const alvo of prioridades) {
    const valor = valores.find((item) => !usados.has(item.chave) && (item.chave.includes(alvo) || alvo.includes(item.chave)));
    if (valor) {
      usados.add(valor.chave);
      escolhidos.push(`${valor.nome}: ${valor.valorTexto}`);
    }
    if (escolhidos.length >= 3) break;
  }

  for (const valor of valores) {
    if (escolhidos.length >= 3) break;
    if (usados.has(valor.chave)) continue;
    usados.add(valor.chave);
    escolhidos.push(`${valor.nome}: ${valor.valorTexto}`);
  }

  if (escolhidos.length) return escolhidos.join(' | ');
  return documento.clinical_summary || 'Sem valores extraidos';
}

function alertasDoDocumento(documento: DocumentoPacienteApi) {
  const biomarcadores = biomarcadoresDoDocumento(documento).filter(biomarcadorAlterado);
  const achados = achadosDoDocumento(documento).filter((item) => criticidadeDeItem(item));
  const risco = riscoDoDocumento(documento);
  return Math.max(biomarcadores.length + achados.length, risco?.nivel ? 1 : 0);
}

export function resumirDocumentoClinico(documento: DocumentoPacienteApi): DocumentoClinicoResumo {
  const grupo = classificarDocumentoClinico(documento);
  const config = grupoConfig(grupo);
  const { data, origem } = dataRealizacaoDocumento(documento);
  const alertas = alertasDoDocumento(documento);
  const alertaClasse: DocumentoClinicoResumo['alertaClasse'] = alertas >= 2 ? 'risco' : alertas === 1 ? 'atencao' : 'sem-alerta';
  const alertaRotulo = alertas >= 2 ? `${alertas} alertas de risco` : alertas === 1 ? '1 alerta de atenção' : 'Sem alertas';

  return {
    documento,
    grupo,
    grupoTitulo: config.titulo,
    marcador: config.marcador,
    tipo: config.titulo,
    dataRealizacao: data,
    dataRealizacaoLabel: origem === 'upload' ? `Upload ${formatarData(data)}` : formatarData(data),
    dataOrigem: origem,
    resumoValores: resumoValoresDocumento(documento, grupo),
    alertas,
    alertaClasse,
    alertaRotulo,
    maisRecente: false,
  };
}

export function agruparDocumentosClinicos(documentos: DocumentoPacienteApi[]): GrupoDocumentoClinico[] {
  const resumos = documentos
    .map(resumirDocumentoClinico)
    .sort((a, b) => b.dataRealizacao.getTime() - a.dataRealizacao.getTime());

  return GRUPOS.map((grupo) => {
    const documentosGrupo = resumos
      .filter((documento) => documento.grupo === grupo.id)
      .map((documento, index) => ({ ...documento, maisRecente: index === 0 }));
    return {
      ...grupo,
      documentos: documentosGrupo,
      total: documentosGrupo.length,
    };
  });
}

export function opcoesEvolucaoGrupo(grupo: GrupoDocumentoClinico) {
  const contagem = new Map<string, { nome: string; count: number }>();
  for (const resumo of grupo.documentos) {
    for (const valor of valoresDoDocumento(resumo.documento)) {
      if (valor.valor === null) continue;
      const chave = valor.chave;
      const atual = contagem.get(chave) || { nome: valor.nome, count: 0 };
      atual.count += 1;
      contagem.set(chave, atual);
    }
  }
  return [...contagem.values()]
    .filter((item) => item.count >= 2)
    .sort((a, b) => b.count - a.count || a.nome.localeCompare(b.nome))
    .map((item) => item.nome);
}

export function serieValorGrupo(grupo: GrupoDocumentoClinico, nomeValor: string): PontoSerieDocumento[] {
  const alvo = chaveClinica(nomeValor);
  return grupo.documentos
    .flatMap((resumo) => {
      const valor = valoresDoDocumento(resumo.documento).find((item) => item.chave === alvo || item.chave.includes(alvo) || alvo.includes(item.chave));
      if (!valor || valor.valor === null) return [];
      return [{
        data: resumo.dataRealizacaoLabel,
        valor: valor.valor,
        valorTexto: valor.valorTexto,
        unidade: valor.unidade,
        documento: resumo.documento,
      }];
    })
    .reverse();
}

function statusNlr(nlr: number): StatusPaciente {
  if (nlr >= 5) return 'critico';
  if (nlr >= 3) return 'atencao';
  return 'estavel';
}

function statusDeltaNlr(delta: number, nlr: number): StatusPaciente {
  if (delta > 60 || nlr > 5) return 'critico';
  if (delta >= 15) return 'atencao';
  return 'estavel';
}

function statusSiri(siri: number): StatusPaciente {
  if (siri < 0.1) return 'critico';
  if (siri < 0.25) return 'atencao';
  return 'estavel';
}

function normalizarMinMax(value: number, min: number, max: number) {
  if (!Number.isFinite(value) || max <= min) return 0.5;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

function statusZScore(z: number): StatusPaciente {
  const abs = Math.abs(z);
  if (abs >= 3.5) return 'critico';
  if (abs >= 2.5) return 'atencao';
  return 'estavel';
}

function referenciaNlrPorTumor(paciente?: Partial<Pick<Paciente, 'diagnostico'>> | null) {
  const diagnostico = normalizarNome(paciente?.diagnostico || '');
  if (diagnostico.includes('melanoma')) return '< 4,0 ajustado ao perfil tumoral';
  if (diagnostico.includes('renal')) return '< 3,5 ajustado ao perfil tumoral';
  return '< 3,0 ajustado ao perfil tumoral';
}

function metricasDeSnapshot(snapshot: BiomarkerSnapshot | null): Partial<Record<'nlr' | 'delta' | 'siri' | 'z', MetricaClinica>> {
  if (!snapshot) return {};
  const nlr = Number(snapshot.nlr);
  const delta = Number(snapshot.delta_nlr);
  const siri = Number(snapshot.siri);
  const zScores = (typeof snapshot.z_scores === 'object' ? snapshot.z_scores : {}) as Record<string, number>;
  const zEntries = Object.entries(zScores).map(([nome, z]) => [nome, Math.abs(Number(z) || 0), Number(z) || 0] as const);
  zEntries.sort((a, b) => b[1] - a[1]);
  const zMaior = zEntries[0];

  return {
    nlr: Number.isFinite(nlr) ? {
      nome: 'NLR',
      valor: nlr.toFixed(2),
      referencia: '< 3,0',
      tendencia: Number.isFinite(delta) && delta > 5 ? 'subindo' : 'estavel',
      status: statusNlr(nlr),
    } : undefined,
    delta: Number.isFinite(delta) ? {
      nome: 'Delta NLR',
      valor: `${delta.toFixed(1)}%`,
      referencia: '< +15%',
      tendencia: delta > 0 ? 'subindo' : 'descendo',
      status: statusDeltaNlr(delta, Number.isFinite(nlr) ? nlr : 0),
    } : undefined,
    siri: Number.isFinite(siri) ? {
      nome: 'SIRI',
      valor: siri.toFixed(2),
      referencia: 'maior e melhor',
      tendencia: 'estavel',
      status: statusSiri(siri),
    } : undefined,
    z: zMaior && zMaior[1] > 0 ? {
      nome: 'Z-Score adaptativo',
      valor: zMaior[2].toFixed(2),
      referencia: `${zMaior[0]} |Z| < 2,5`,
      tendencia: zMaior[1] >= 2.5 ? 'subindo' : 'estavel',
      status: statusZScore(zMaior[2]),
    } : undefined,
  };
}

function statusProbabilidadeMl(probabilidade: number): StatusPaciente {
  if (probabilidade >= 0.75) return 'critico';
  if (probabilidade >= 0.45) return 'atencao';
  return 'estavel';
}

function perfilAprendizado(snapshot: BiomarkerSnapshot | null) {
  return snapshot?.learning_profile || null;
}

function hemogramasComNlr(documentos: DocumentoPacienteApi[]) {
  return documentos
    .filter(documentoConfirmado)
    .map((documento) => {
      const nlr = calcularNlrDoDocumento(documento);
      if (!nlr) return null;
      return { ...nlr, data: dataRealizacaoDocumento(documento).data };
    })
    .filter((item): item is NonNullable<typeof item> => Boolean(item))
    .sort((a, b) => b.data.getTime() - a.data.getTime());
}

function valoresNumericosPorChave(documentos: DocumentoPacienteApi[]) {
  const mapa = new Map<string, Array<{ nome: string; valor: number; documento: DocumentoPacienteApi; data: Date }>>();
  for (const documento of documentos.filter(documentoConfirmado)) {
    for (const item of valoresDoDocumento(documento)) {
      if (item.valor === null) continue;
      const chave = item.chave;
      const atual = mapa.get(chave) || [];
      atual.push({ nome: item.nome, valor: item.valor, documento, data: dataRealizacaoDocumento(documento).data });
      mapa.set(chave, atual);
    }
  }
  for (const serie of mapa.values()) {
    serie.sort((a, b) => b.data.getTime() - a.data.getTime());
  }
  return mapa;
}

function maiorZScoreDocumental(documentos: DocumentoPacienteApi[]) {
  const series = valoresNumericosPorChave(documentos);
  let maior: { nome: string; z: number; documento: DocumentoPacienteApi } | null = null;

  for (const serie of series.values()) {
    if (serie.length < 3) continue;
    const [atual, ...historico] = serie;
    const media = historico.reduce((sum, item) => sum + item.valor, 0) / historico.length;
    const variancia = historico.length > 1
      ? historico.reduce((sum, item) => sum + (item.valor - media) ** 2, 0) / (historico.length - 1)
      : 0;
    const desvio = Math.sqrt(variancia);
    if (!desvio) continue;
    const z = (atual.valor - media) / desvio;
    if (!maior || Math.abs(z) > Math.abs(maior.z)) maior = { nome: atual.nome, z, documento: atual.documento };
  }

  return maior;
}

function buscarValorMaisRecente(documentos: DocumentoPacienteApi[], nomes: string[], opcoes: { preferirAbsoluto?: boolean } = {}) {
  const item = buscarBiomarcadorDocumento(documentos, nomes, opcoes);
  if (!item) return null;
  const valor = numeroDeBiomarcador(item.valor ?? item.value);
  if (valor === null) return null;
  return {
    valor,
    unidade: String(item.unidade || item.unit || ''),
    item,
    documento: item.documento,
  };
}

function calcularSiriDocumental(documentos: DocumentoPacienteApi[], nlrAtual: number | null, linfocitosAtual: number | null, paciente?: Partial<Pick<Paciente, 'pdL1'>> | null) {
  const pdL1Doc = buscarValorMaisRecente(documentos, ['pd-l1', 'pdl1']);
  const ctdnaDoc = buscarValorMaisRecente(documentos, ['ctdna', 'dna tumoral circulante']);
  const pdL1Paciente = numeroDeBiomarcador(paciente?.pdL1);
  const pdL1 = pdL1Doc?.valor ?? pdL1Paciente;
  const ctdna = ctdnaDoc?.valor ?? null;
  const faltantes: string[] = [];

  if (nlrAtual === null) faltantes.push('NLR');
  if (linfocitosAtual === null) faltantes.push('linfocitos');
  if (pdL1 === null) faltantes.push('PD-L1');
  if (ctdna === null) faltantes.push('ctDNA');

  if (faltantes.length || nlrAtual === null || linfocitosAtual === null || pdL1 === null || ctdna === null) {
    return { valor: null, faltantes };
  }

  const nlrNorm = normalizarMinMax(nlrAtual, 0.5, 8);
  const pdL1Norm = normalizarMinMax(pdL1, 0, 100);
  const lymphocytesNorm = normalizarMinMax(linfocitosAtual, 400, 3500);
  const ctDNANorm = normalizarMinMax(ctdna, 0, 500);
  const valor = 0.3 * nlrNorm + 0.25 * (1 - pdL1Norm) + 0.25 * lymphocytesNorm - 0.2 * ctDNANorm;
  return { valor, faltantes: [] };
}

function nivelPorStatusPaciente(status?: Paciente['status'] | null) {
  if (status === 'critico') return 3;
  if (status === 'risco-biologico') return 2;
  if (status === 'monitoramento' || status === 'atencao') return 1;
  return 0;
}

function metricasCompostas(
  snapshot: BiomarkerSnapshot | null,
  documentos: DocumentoPacienteApi[],
  paciente?: Partial<Pick<Paciente, 'diagnostico' | 'pdL1' | 'status' | 'resumo'>> | null,
) {
  const docsProcessados = documentos.filter((d) => d.processing_status === 'processed');
  const snapshots = metricasDeSnapshot(snapshot);
  const aprendizado = perfilAprendizado(snapshot);
  const hemogramas = hemogramasComNlr(docsProcessados);
  const atual = hemogramas[0] || null;
  const nlrAtual = atual?.nlr ?? null;
  const linfocitosAtual = atual?.linf ?? null;
  const completude: string[] = [];

  const metricas: MetricaClinica[] = [];

  if (atual) {
    metricas.push({
      nome: 'NLR',
      valor: atual.nlr.toFixed(2),
      referencia: referenciaNlrPorTumor(paciente),
      tendencia: 'estavel',
      status: statusNlr(atual.nlr),
    });
    completude.push(`NLR ativo - ${formatarData(atual.data)} (${atual.documento.file_name})`);
  } else if (snapshots.nlr) {
    metricas.push(snapshots.nlr);
    completude.push('NLR ativo pelo último snapshot do motor biológico.');
  } else {
    metricas.push({ nome: 'NLR', valor: '-', referencia: 'aguardando neutrofilos e linfocitos absolutos', tendencia: 'estavel', status: 'estavel' });
    completude.push('NLR aguardando neutrofilos e linfocitos absolutos.');
  }

  if (hemogramas.length >= 2 && atual) {
    const historico = hemogramas.slice(1);
    const baseline = historico.reduce((sum, item) => sum + item.nlr, 0) / historico.length;
    const delta = ((atual.nlr - baseline) / baseline) * 100;
    metricas.push({
      nome: 'Delta NLR',
      valor: `${delta.toFixed(1)}%`,
      referencia: '< +15% vs baseline individual',
      tendencia: delta > 0 ? 'subindo' : 'descendo',
      status: statusDeltaNlr(delta, atual.nlr),
    });
    completude.push(`Delta NLR ativo - baseline com ${historico.length} hemograma(s) anterior(es).`);
  } else if (snapshots.delta) {
    metricas.push(snapshots.delta);
    completude.push('Delta NLR ativo pelo snapshot do motor biológico.');
  } else {
    metricas.push({ nome: 'Delta NLR', valor: '-', referencia: 'aguardando 2o hemograma', tendencia: 'estavel', status: 'estavel' });
    completude.push(hemogramas.length === 1 ? 'Delta NLR aguardando 2o hemograma.' : 'Delta NLR aguardando hemogramas seriados.');
  }

  const siri = calcularSiriDocumental(docsProcessados, nlrAtual, linfocitosAtual, paciente);
  if (siri.valor !== null) {
    metricas.push({
      nome: 'SIRI',
      valor: siri.valor.toFixed(2),
      referencia: 'composto NLR/PD-L1/linfocitos/ctDNA',
      tendencia: 'estavel',
      status: statusSiri(siri.valor),
    });
    completude.push('SIRI ativo - variáveis imunes e moleculares disponíveis.');
  } else if (snapshots.siri) {
    metricas.push(snapshots.siri);
    completude.push('SIRI ativo pelo snapshot do motor biológico.');
  } else {
    metricas.push({ nome: 'SIRI', valor: '-', referencia: `faltam ${siri.faltantes.join(', ') || 'variaveis'}`, tendencia: 'estavel', status: 'estavel' });
    completude.push(`SIRI incompleto - faltam ${siri.faltantes.join(', ') || 'variáveis obrigatorias'}.`);
  }

  const zDoc = maiorZScoreDocumental(docsProcessados);
  if (zDoc) {
    metricas.push({
      nome: 'Z-Score adaptativo',
      valor: zDoc.z.toFixed(2),
      referencia: `${zDoc.nome} |Z| < 2,5`,
      tendencia: Math.abs(zDoc.z) >= 2.5 ? 'subindo' : 'estavel',
      status: statusZScore(zDoc.z),
    });
    completude.push(`Z-Score ativo - maior desvio em ${zDoc.nome}.`);
  } else if (snapshots.z) {
    metricas.push(snapshots.z);
    completude.push('Z-Score ativo pelo snapshot do motor biológico.');
  } else {
    metricas.push({ nome: 'Z-Score adaptativo', valor: '-', referencia: 'aguardando baseline individual', tendencia: 'estavel', status: 'estavel' });
    completude.push('Z-Score aguardando baseline com 3 medidas da mesma variavel.');
  }

  const probabilidadeMl = Number(aprendizado?.last_prediction?.probability);
  if (Number.isFinite(probabilidadeMl)) {
    const confianca = Number(aprendizado?.confidence ?? aprendizado?.last_prediction?.confidence ?? 0);
    metricas.push({
      nome: 'ML paciente',
      valor: `${(probabilidadeMl * 100).toFixed(1)}%`,
      referencia: `${aprendizado?.calibration_stage || 'insuficiente'} - confiança ${(confianca * 100).toFixed(0)}%`,
      tendencia: probabilidadeMl >= 0.45 ? 'subindo' : 'estavel',
      status: statusProbabilidadeMl(probabilidadeMl),
    });
    completude.push(`ML local ativo - ${aprendizado?.training_count || 0} treino(s) deste paciente.`);
  } else {
    completude.push('ML local aguardando 2 snapshots para iniciar treino supervisionado.');
  }

  return { metricas, completude, hemogramas, zDoc };
}

function nivelNlr(delta: number | null, nlr: number | null) {
  if (nlr !== null && nlr > 5) return 3;
  if (delta !== null && delta > 60) return 3;
  if (delta !== null && delta >= 35) return 2;
  if (delta !== null && delta >= 15) return 1;
  if (nlr !== null && nlr >= 3) return 1;
  return 0;
}

function deltaAtualDosHemogramas(hemogramas: ReturnType<typeof hemogramasComNlr>) {
  if (hemogramas.length < 2) return null;
  const atual = hemogramas[0];
  const historico = hemogramas.slice(1);
  const baseline = historico.reduce((sum, item) => sum + item.nlr, 0) / historico.length;
  return ((atual.nlr - baseline) / baseline) * 100;
}

function serieNumericaPorAlias(documentos: DocumentoPacienteApi[], nomes: string[], opcoes: { preferirAbsoluto?: boolean } = {}) {
  const alvos = nomes.map(chaveClinica);
  const pontos: Array<{ valor: number; item: Record<string, unknown>; documento: DocumentoPacienteApi; data: Date }> = [];
  for (const documento of documentos.filter(documentoConfirmado)) {
    for (const item of biomarcadoresDoDocumento(documento)) {
      const chave = chaveClinica(item.nome || item.name);
      if (!alvos.some((alvo) => chave.includes(alvo) || alvo.includes(chave))) continue;
      if (opcoes.preferirAbsoluto && (!ehAbsoluto(item) || ehPercentual(item))) continue;
      const valor = numeroDeBiomarcador(item.valor ?? item.value);
      if (valor === null) continue;
      pontos.push({ valor, item, documento, data: dataRealizacaoDocumento(documento).data });
    }
  }
  return pontos.sort((a, b) => b.data.getTime() - a.data.getTime());
}

function sinaisConfluencia(documentos: DocumentoPacienteApi[], hemogramas: ReturnType<typeof hemogramasComNlr>, deltaNlr: number | null) {
  const sinais: Array<{ peso: number; texto: string }> = [];
  const atualNlr = hemogramas[0] || null;
  if (atualNlr && (atualNlr.nlr >= 3 || (deltaNlr !== null && deltaNlr >= 35))) {
    sinais.push({
      peso: 0.3,
      texto: deltaNlr !== null
        ? `Delta NLR de ${deltaNlr.toFixed(1)}% (Hemograma - ${formatarData(atualNlr.data)})`
        : `NLR ${atualNlr.nlr.toFixed(2)} (Hemograma - ${formatarData(atualNlr.data)})`,
    });
  }

  const ldh = serieNumericaPorAlias(documentos, ['ldh', 'lactato desidrogenase']);
  if (ldh.length) {
    const atual = ldh[0];
    const anterior = ldh[1];
    const dias = anterior ? Math.max(1, (atual.data.getTime() - anterior.data.getTime()) / (24 * 60 * 60 * 1000)) : 1;
    const taxa = anterior ? (atual.valor - anterior.valor) / dias : 0;
    if (atual.valor > 250 || taxa > 5) {
      sinais.push({
        peso: 0.25,
        texto: anterior && taxa > 5
          ? `LDH em aceleracao (${taxa.toFixed(1)} U/L/dia, Painel - ${formatarData(atual.data)})`
          : `LDH ${formatarNumero(atual.valor, 0)} U/L (Painel - ${formatarData(atual.data)})`,
      });
    }
  }

  const enzimas = ['ast', 'alt', 'tgo', 'tgp', 'bilirrubina', 'lipase', 'amilase'];
  const enzimaAlterada = documentos
    .filter(documentoConfirmado)
    .flatMap((documento) => biomarcadoresDoDocumento(documento).map((item) => ({ item, documento })))
    .find(({ item }) => enzimas.some((alvo) => chaveClinica(item.nome || item.name).includes(alvo)) && biomarcadorAlterado(item));
  if (enzimaAlterada) {
    sinais.push({ peso: 0.2, texto: `${nomeBiomarcador(enzimaAlterada.item)} alterado (${enzimaAlterada.documento.file_name})` });
  }

  const ctdna = serieNumericaPorAlias(documentos, ['ctdna', 'dna tumoral circulante']);
  if (ctdna.length >= 2 && ctdna[0].valor > ctdna[1].valor) {
    sinais.push({ peso: 0.25, texto: `ctDNA em alta (${ctdna[0].documento.file_name})` });
  } else if (ctdna[0] && biomarcadorAlterado(ctdna[0].item)) {
    sinais.push({ peso: 0.25, texto: `ctDNA alterado (${ctdna[0].documento.file_name})` });
  }

  return sinais;
}

export function calcularSaudePaciente(
  snapshot: BiomarkerSnapshot | null,
  documentos: DocumentoPacienteApi[],
  paciente?: Partial<Pick<Paciente, 'diagnostico' | 'pdL1' | 'status' | 'resumo'>> | null,
): SaudePacienteCalculada {
  const docsProcessados = documentos.filter((d) => d.processing_status === 'processed');
  const aprendizado = perfilAprendizado(snapshot);
  const riscosDocumento = riscosDeDocumentos(docsProcessados);
  const riscoPrincipal = riscosDocumento[0] || null;
  const nivelDocumento = riscosDocumento.reduce((maior, risco) => Math.max(maior, nivelPonderadoDocumento(risco)), 0);
  const { metricas, completude, hemogramas, zDoc } = metricasCompostas(snapshot, docsProcessados, paciente);
  const deltaNlr = deltaAtualDosHemogramas(hemogramas);
  const nlrAtual = hemogramas[0]?.nlr ?? (Number.isFinite(Number(snapshot?.nlr)) ? Number(snapshot?.nlr) : null);
  const nlrLevel = Math.max(Number(snapshot?.nlr_alert_level ?? 0), nivelNlr(deltaNlr, nlrAtual));
  const zLevel = zDoc ? (Math.abs(zDoc.z) >= 3.5 ? 3 : Math.abs(zDoc.z) >= 2.5 ? 1 : 0) : 0;
  const sinais = sinaisConfluencia(docsProcessados, hemogramas, deltaNlr);
  const confluenceScore = sinais.reduce((sum, sinal) => sum + sinal.peso, 0);
  const confluenceLevel = Math.max(Number(snapshot?.confluence_score ?? 0) >= 0.55 ? 2 : 0, confluenceScore >= 0.55 ? 2 : 0);
  const snapshotLevel = Math.max(Number(snapshot?.overall_alert_level ?? 0), Number(snapshot?.nlr_alert_level ?? 0));
  const patientLevel = nivelPorStatusPaciente(paciente?.status);
  const metricasCriticas = metricas.filter((m) => m.valor !== '-' && m.status === 'critico').length;
  const metricasAtencao = metricas.filter((m) => m.valor !== '-' && m.status === 'atencao').length;

  if (!docsProcessados.length && !snapshot && patientLevel === 0) {
    return {
      status: 'sem-dados',
      statusBadge: 'sem-dados',
      rotulo: 'Sem dados suficientes',
      resumo: 'Nenhum exame digitalizado com biomarcadores calculaveis. Faca upload de um hemograma, painel laboratorial ou laudo.',
      metricas: [],
      completude: [],
      rastreabilidade: [],
      temDadosSuficientes: false,
    };
  }

  const level = Math.max(
    snapshotLevel,
    nivelDocumento,
    nlrLevel,
    zLevel,
    confluenceLevel,
    patientLevel,
    metricasCriticas ? 3 : 0,
    metricasAtencao >= 2 ? 2 : metricasAtencao >= 1 ? 1 : 0,
  );

  let status: StatusSaudeClinico = 'estavel';
  if (level >= 3) status = 'critico';
  else if (level >= 2) status = 'risco-biologico';
  else if (level >= 1) status = 'monitoramento';

  const rotulos: Record<StatusSaudeClinico, string> = {
    estavel: 'Estável',
    monitoramento: 'Monitoramento - Nível 1',
    'risco-biologico': 'Risco biológico - Nível 2',
    critico: 'Emergência crítica - Nível 3',
    'sem-dados': 'Sem dados suficientes',
  };

  const rastreabilidade: string[] = [];
  if (level >= 2 && sinais.length >= 2) {
    rastreabilidade.push(...sinais.slice(0, 3).map((sinal) => sinal.texto));
  }
  if (deltaNlr !== null && (deltaNlr >= 15 || (nlrAtual !== null && nlrAtual >= 3)) && hemogramas[0]) {
    rastreabilidade.push(`NLR ${hemogramas[0].nlr.toFixed(2)} e Delta NLR ${deltaNlr.toFixed(1)}% (${hemogramas[0].documento.file_name})`);
  }
  if (zDoc && Math.abs(zDoc.z) >= 2.5) {
    rastreabilidade.push(`Z-Score ${zDoc.z.toFixed(2)} em ${zDoc.nome} (${zDoc.documento.file_name})`);
  }
  if (riscoPrincipal && nivelPonderadoDocumento(riscoPrincipal) > 0) {
    rastreabilidade.push(`${riscoPrincipal.rotulo} em ${riscoPrincipal.documento.file_name}`);
  }
  if (patientLevel > 0 && paciente?.resumo) {
    rastreabilidade.push(paciente.resumo);
  }
  if (aprendizado?.ai_summary) {
    rastreabilidade.push(`ML local: ${aprendizado.ai_summary}`);
  }

  const rastrosUnicos = [...new Set(rastreabilidade)].slice(0, 4);
  const resumo = (() => {
    if (status === 'estavel') return 'Quadro composto estável: documentos recentes sem confluencia biológica ou alerta ativo.';
    if (level >= 2 && sinais.length >= 2) {
      return `Nível ${level} determinado pela confluencia entre ${sinais.slice(0, 2).map((sinal) => sinal.texto).join(' e ')}.`;
    }
    if (rastrosUnicos.length) return `Nível ${level} determinado por ${rastrosUnicos[0]}.`;
    if (riscoPrincipal) return riscoPrincipal.resumo;
    return status === 'monitoramento'
      ? 'Alteracao isolada ou tendência a monitorar nos documentos recentes.'
      : status === 'risco-biologico'
        ? 'Multiplos sinais biologicos em confluencia; revisão clínica prioritaria.'
        : 'NLR elevado, Z-Score crítico ou projeção de falência; intervenção urgente.';
  })();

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
    resumo,
    metricas,
    completude,
    rastreabilidade: rastrosUnicos,
    temDadosSuficientes: true,
  };
}

export function resumoDocumentoCard(documento: DocumentoPacienteApi) {
  const resumo = resumirDocumentoClinico(documento);
  return {
    tipo: resumo.tipo,
    biomarcadores: resumo.resumoValores,
    alertas: resumo.alertas,
    data: resumo.dataRealizacaoLabel,
    alertaClasse: resumo.alertaClasse,
    alertaRotulo: resumo.alertaRotulo,
  };
}
