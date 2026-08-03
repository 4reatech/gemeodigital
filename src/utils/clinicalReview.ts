import type { AchadoClinico, BiomarcadorClinico, ProcessamentoClinicoValido } from './clinicalDocument';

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

function statusBiomarcadorRevisado(item: ItemRevisaoClinica) {
  const numero = numeroClinico(item.valorConfirmado);
  const faixa = inferirFaixa(item.nome);
  const min = item.referencia_min ?? faixa?.min;
  const max = item.referencia_max ?? faixa?.max;
  const temReferenciaNumerica = typeof min === 'number' || typeof max === 'number';
  const statusOriginal = String(item.status || '').toUpperCase();
  const statusPreservavel = ['ABAIXO', 'ACIMA', 'NORMAL', 'IDENTIFICADO'].includes(statusOriginal)
    ? statusOriginal as NonNullable<BiomarcadorClinico['status']>
    : undefined;

  if (numero !== null && temReferenciaNumerica) {
    if (typeof min === 'number' && numero < min) {
      return { status: 'ABAIXO' as const, critico: true, criticidade: 'atencao' as const };
    }
    if (typeof max === 'number' && numero > max) {
      return { status: 'ACIMA' as const, critico: true, criticidade: 'atencao' as const };
    }
    return { status: 'NORMAL' as const, critico: false, criticidade: 'estavel' as const };
  }

  if (item.origem === 'corrigido_manual' || item.origem === 'digitado_manual') {
    return {
      status: numero === null ? 'IDENTIFICADO' as const : 'NORMAL' as const,
      critico: false,
      criticidade: 'estavel' as const,
    };
  }

  const criticidadeOriginal = String(item.criticidade || '').toLowerCase();
  const criticidade = criticidadeOriginal === 'critico' || criticidadeOriginal === 'atencao'
    ? criticidadeOriginal as BiomarcadorClinico['criticidade']
    : 'estavel' as const;

  return {
    status: statusPreservavel ?? (numero === null ? 'IDENTIFICADO' as const : 'NORMAL' as const),
    critico: criticidade === 'critico' || criticidade === 'atencao',
    criticidade,
  };
}

function achadosCriticosRevisados(biomarcadores: BiomarcadorClinico[], tipoExame: string): AchadoClinico[] {
  const achados = biomarcadores
    .filter((item) => item.critico || item.criticidade === 'critico' || item.criticidade === 'atencao')
    .map((item) => ({
      descricao: `${item.nome} ${item.status === 'ABAIXO' ? 'abaixo' : item.status === 'ACIMA' ? 'acima' : 'alterado'} do intervalo revisado (${item.valor}${item.unidade ? ` ${item.unidade}` : ''}).`,
      criticidade: item.criticidade || 'atencao',
      origem: 'revisao_clinica',
    } as AchadoClinico));

  if (achados.length) return achados;

  return [{
    descricao: `${tipoExame || 'Documento'} revisado pelo médico sem alerta automático pelos valores confirmados.`,
    criticidade: 'estavel',
    origem: 'revisao_clinica',
  }];
}

function riscoClinicoRevisado(biomarcadores: BiomarcadorClinico[], achados: AchadoClinico[]) {
  const alterados = biomarcadores.filter((item) => item.critico || item.criticidade === 'critico' || item.criticidade === 'atencao' || item.status === 'ACIMA' || item.status === 'ABAIXO');
  const criticos = alterados.filter((item) => item.critico || item.criticidade === 'critico');
  const atencao = alterados.filter((item) => item.criticidade === 'atencao');
  let nivel = 0;

  if (criticos.length >= 2) nivel = 3;
  else if (criticos.length >= 1 || alterados.length >= 2 || atencao.length >= 2) nivel = 2;
  else if (alterados.length >= 1 || atencao.length >= 1) nivel = 1;

  const achadosPrioritarios = achados.filter((achado) => achado.criticidade !== 'estavel');
  const resumo = nivel > 0
    ? `Nível ${nivel} recalculado pelos valores confirmados na revisão clínica.`
    : 'Valores revisados pelo médico sem sinal automático de alerta.';

  return {
    nivel,
    rotulo: nivel === 3 ? 'Emergência crítica' : nivel === 2 ? 'Risco biológico' : nivel === 1 ? 'Monitoramento' : 'Estável',
    statusPaciente: nivel === 3 ? 'emergencia' : nivel === 2 ? 'risco' : nivel === 1 ? 'monitoramento' : 'estavel',
    resumo,
    recomendacao: nivel > 0 ? 'Revisar no contexto clínico e correlacionar com o exame original.' : 'Manter acompanhamento conforme rotina clínica.',
    justificativas: achadosPrioritarios.length
      ? achadosPrioritarios.map((achado) => achado.descricao)
      : ['Nenhum valor confirmado permaneceu fora dos parâmetros revisados.'],
    origem: 'revisao_clinica',
    revisado: true,
  };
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
  const itensRevisados = itens.map((item) => {
    const classificacao = statusBiomarcadorRevisado(item);
    return {
      ...item,
      status: classificacao.status,
      criticidade: classificacao.criticidade,
    };
  });

  const biomarcadores = itensRevisados
    .filter((item) => String(item.valorConfirmado).trim())
    .map((item) => {
      const classificacao = statusBiomarcadorRevisado(item);
      return {
        nome: item.nome,
        valor: item.valorConfirmado,
        unidade: item.unidade,
        referencia: item.referencia,
        referencia_min: item.referencia_min,
        referencia_max: item.referencia_max,
        status: classificacao.status,
        critico: classificacao.critico,
        criticidade: classificacao.criticidade,
        exame_codigo: item.exame_codigo,
        exame_nome: item.exame_nome,
        secao_categoria: item.secao_categoria,
        origem_valor: item.origem,
        tipo_valor: item.tipoValor,
        trecho_original: item.trechoOriginal,
        pagina: item.pagina,
        indice_linha: item.indiceLinha,
      };
    });

  const clinical_review: RevisaoClinicaConfirmada = {
    confirmed: true,
    confirmed_at: new Date().toISOString(),
    confirmed_by_role: 'medico_operador',
    source,
    items: itensRevisados,
  };
  const criticalFindings = achadosCriticosRevisados(biomarcadores, processamento.tipoExame);
  const riscoClinico = riscoClinicoRevisado(biomarcadores, criticalFindings);
  const clinicalSummary = `${processamento.tipoExame} revisado com ${biomarcadores.length} valor(es) confirmado(s). ${riscoClinico.resumo}`;

  return {
    ...processamento,
    structuredData: {
      ...processamento.structuredData,
      biomarcadores,
      clinical_review,
      revisao_clinica: clinical_review,
      risco_clinico: riscoClinico,
      riscoClinico,
      achados_criticos: criticalFindings.filter((achado) => achado.criticidade !== 'estavel').map((achado) => achado.descricao),
      resumo_ia: clinicalSummary,
    },
    biomarcadores,
    criticalFindings,
    clinicalSummary,
  };
}
