import type { BiomarcadorClinico, ProcessamentoClinicoValido } from './clinicalDocument';

export type OrigemValorClinico = 'ia_sem_alteracao' | 'corrigido_manual' | 'digitado_manual';

export type ItemRevisaoClinica = {
  id: string;
  nome: string;
  valorOriginal: string;
  valorConfirmado: string;
  unidade: string;
  referencia: string;
  referencia_min?: number;
  referencia_max?: number;
  status?: string;
  criticidade?: string;
  origem: OrigemValorClinico;
  trechoOriginal: string;
  pagina?: number;
  indiceLinha?: number;
  tipoValor?: 'absoluto' | 'percentual' | 'texto';
  exame_codigo?: string;
  exame_nome?: string;
  secao_categoria?: string;
};

export type RevisaoClinicaConfirmada = {
  confirmed: true;
  confirmed_at: string;
  confirmed_by_role: 'medico_operador';
  source: 'ia_revisada' | 'entrada_manual';
  items: ItemRevisaoClinica[];
};

type FaixaFisiologica = {
  min?: number;
  max?: number;
  unidadePreferida?: string;
  tipoValor?: ItemRevisaoClinica['tipoValor'];
};

const faixas: Record<string, FaixaFisiologica> = {
  hemoglobina: { min: 3, max: 25, unidadePreferida: 'g/dL' },
  leucocitos: { min: 100, max: 200000, unidadePreferida: '/mm3' },
  neutrofilos: { min: 100, max: 150000, unidadePreferida: '/mm3', tipoValor: 'absoluto' },
  neutrofilosabs: { min: 100, max: 150000, unidadePreferida: '/mm3', tipoValor: 'absoluto' },
  linfocitos: { min: 50, max: 100000, unidadePreferida: '/mm3', tipoValor: 'absoluto' },
  linfocitosabs: { min: 50, max: 100000, unidadePreferida: '/mm3', tipoValor: 'absoluto' },
  plaquetas: { min: 1000, max: 1500000, unidadePreferida: '/mm3' },
  ldh: { min: 20, max: 10000, unidadePreferida: 'U/L' },
  pcr: { min: 0, max: 500, unidadePreferida: 'mg/L' },
  albumina: { min: 0.5, max: 8, unidadePreferida: 'g/dL' },
  cea: { min: 0, max: 10000, unidadePreferida: 'ng/mL' },
  ca125: { min: 0, max: 10000, unidadePreferida: 'U/mL' },
  ca199: { min: 0, max: 100000, unidadePreferida: 'U/mL' },
  afp: { min: 0, max: 100000, unidadePreferida: 'ng/mL' },
  psa: { min: 0, max: 10000, unidadePreferida: 'ng/mL' },
  betahcg: { min: 0, max: 1000000, unidadePreferida: 'mUI/mL' },
  pdl1: { min: 0, max: 100, unidadePreferida: '%', tipoValor: 'percentual' },
  tmb: { min: 0, max: 1000, unidadePreferida: 'mut/Mb' },
  ctdna: { min: 0, max: 100000 },
};

export function normalizarChaveClinica(valor: string) {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toLowerCase();
}

export function numeroClinico(valor: unknown) {
  const texto = String(valor ?? '').trim();
  if (!texto) return null;
  const match = texto.match(/-?\d[\d.,]*/)?.[0];
  if (!match) return null;
  let normalizado = match;
  if (normalizado.includes(',') && normalizado.includes('.')) {
    normalizado = normalizado.lastIndexOf(',') > normalizado.lastIndexOf('.')
      ? normalizado.replace(/\./g, '').replace(',', '.')
      : normalizado.replace(/,/g, '');
  } else if (normalizado.includes(',')) {
    normalizado = normalizado.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d{1,3}(?:\.\d{3})+$/.test(normalizado)) {
    normalizado = normalizado.replace(/\./g, '');
  }
  const numero = Number(normalizado);
  return Number.isFinite(numero) ? numero : null;
}

function inferirFaixa(nome: string): FaixaFisiologica | undefined {
  const chave = normalizarChaveClinica(nome);
  return faixas[chave] || Object.entries(faixas).find(([alvo]) => chave.includes(alvo) || alvo.includes(chave))?.[1];
}

export function inferirTipoValor(nome: string, unidade = '', valor = ''): ItemRevisaoClinica['tipoValor'] {
  const chave = normalizarChaveClinica(nome);
  if (chave.includes('abs')) return 'absoluto';
  if (String(unidade || valor).includes('%')) return 'percentual';
  const faixa = inferirFaixa(nome);
  if (faixa?.tipoValor) return faixa.tipoValor;
  if (numeroClinico(valor) !== null) return 'absoluto';
  return 'texto';
}

export function itemRequerAtencao(item: ItemRevisaoClinica) {
  const numero = numeroClinico(item.valorConfirmado);
  if (numero === null) return false;
  const min = item.referencia_min ?? inferirFaixa(item.nome)?.min;
  const max = item.referencia_max ?? inferirFaixa(item.nome)?.max;
  if (typeof min === 'number' && numero < min) return true;
  if (typeof max === 'number' && numero > max) return true;
  return false;
}

export function itemTemBloqueioClinico(item: ItemRevisaoClinica) {
  const chave = normalizarChaveClinica(item.nome);
  const ehDiferencial = chave.includes('neutrofil') || chave.includes('linfocit');
  if (!ehDiferencial) return '';
  const tipo = inferirTipoValor(item.nome, item.unidade, item.valorConfirmado);
  const tipoRegistrado = item.tipoValor || tipo;
  const pareceAbsoluto = tipoRegistrado === 'absoluto' || chave.includes('abs');
  const unidadePercentual = String(item.unidade || item.valorConfirmado).includes('%');
  if (pareceAbsoluto && (tipo === 'percentual' || unidadePercentual)) {
    return 'Percentual não pode ser salvo como valor absoluto para cálculo de NLR.';
  }
  if (pareceAbsoluto && numeroClinico(item.valorConfirmado) !== null && numeroClinico(item.valorConfirmado)! <= 100 && !item.unidade.includes('/')) {
    return 'Confirme se este valor é absoluto. Valores baixos sem unidade podem ser percentuais.';
  }
  return '';
}

function linhasComPagina(texto: string) {
  const linhas: Array<{ texto: string; pagina: number; indiceLinha: number }> = [];
  let pagina = 1;
  let indiceLinha = 0;

  texto.split(/\n|(?<=\.)\s+/).forEach((linhaBruta) => {
    const linha = linhaBruta.trim();
    if (!linha) return;
    const marcador = linha.match(/^\[\[PAGINA\s+(\d+)\]\]$/i);
    if (marcador) {
      pagina = Number(marcador[1]) || pagina;
      indiceLinha = 0;
      return;
    }
    linhas.push({ texto: linha, pagina, indiceLinha });
    indiceLinha += 1;
  });

  return linhas;
}

function localizarTrecho(texto: string, bio: BiomarcadorClinico) {
  const linhas = linhasComPagina(texto);
  const nome = normalizarChaveClinica(bio.nome);
  const valor = String(bio.valor || '').trim();
  const linha = linhas.find((item) => normalizarChaveClinica(item.texto).includes(nome) && (!valor || item.texto.includes(valor)))
    || linhas.find((item) => normalizarChaveClinica(item.texto).includes(nome))
    || linhas.find((item) => valor && item.texto.includes(valor));
  return {
    texto: linha?.texto || 'Trecho não localizado automaticamente; conferir no documento original.',
    pagina: linha?.pagina || 1,
    indiceLinha: linha?.indiceLinha || 0,
  };
}

export function criarItensRevisaoDeProcessamento(processamento: ProcessamentoClinicoValido): ItemRevisaoClinica[] {
  return processamento.biomarcadores.map((bio, index) => {
    const tipoValor = inferirTipoValor(bio.nome, bio.unidade, bio.valor);
    const trecho = localizarTrecho(processamento.extractedText, bio);
    return {
      id: `${normalizarChaveClinica(bio.nome) || 'campo'}-${index}`,
      nome: bio.nome,
      valorOriginal: String(bio.valor ?? ''),
      valorConfirmado: String(bio.valor ?? ''),
      unidade: bio.unidade || inferirFaixa(bio.nome)?.unidadePreferida || '',
      referencia: bio.referencia || 'Conforme laboratório',
      referencia_min: bio.referencia_min,
      referencia_max: bio.referencia_max,
      status: bio.status,
      criticidade: bio.criticidade,
      origem: 'ia_sem_alteracao',
      trechoOriginal: trecho.texto,
      pagina: trecho.pagina,
      indiceLinha: trecho.indiceLinha,
      tipoValor,
      exame_codigo: bio.exame_codigo,
      exame_nome: bio.exame_nome,
      secao_categoria: bio.secao_categoria,
    };
  });
}

export function aplicarRevisaoAoProcessamento(
  processamento: ProcessamentoClinicoValido,
  itens: ItemRevisaoClinica[],
  source: RevisaoClinicaConfirmada['source'],
): ProcessamentoClinicoValido {
  const biomarcadores = itens
    .filter((item) => String(item.valorConfirmado).trim())
    .map((item) => ({
      nome: item.nome,
      valor: item.valorConfirmado,
      unidade: item.unidade,
      referencia: item.referencia,
      referencia_min: item.referencia_min,
      referencia_max: item.referencia_max,
      status: item.status as BiomarcadorClinico['status'],
      critico: itemRequerAtencao(item),
      criticidade: (itemRequerAtencao(item) ? 'atencao' : 'estavel') as BiomarcadorClinico['criticidade'],
      exame_codigo: item.exame_codigo,
      exame_nome: item.exame_nome,
      secao_categoria: item.secao_categoria,
      origem_valor: item.origem,
      tipo_valor: item.tipoValor,
      trecho_original: item.trechoOriginal,
      pagina: item.pagina,
      indice_linha: item.indiceLinha,
    }));

  const clinical_review: RevisaoClinicaConfirmada = {
    confirmed: true,
    confirmed_at: new Date().toISOString(),
    confirmed_by_role: 'medico_operador',
    source,
    items: itens,
  };

  return {
    ...processamento,
    structuredData: {
      ...processamento.structuredData,
      biomarcadores,
      clinical_review,
      revisao_clinica: clinical_review,
    },
    biomarcadores,
    clinicalSummary: `${processamento.clinicalSummary} Valores confirmados em revisão clínica antes do salvamento.`,
  };
}
