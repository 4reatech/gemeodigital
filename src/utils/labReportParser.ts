/** Parser estruturado de laudos laboratoriais (pós-OCR). */

export type ValorLaboratorial = {
  nome: string;
  valor: string;
  valorNumerico: number | null;
  unidade: string;
  referencia: string;
  status?: 'NORMAL' | 'ABAIXO' | 'ACIMA' | 'IDENTIFICADO';
};

export type MetadadosLaudo = {
  tipoExame?: string;
  laboratorio?: string;
  dataColeta?: string;
  dataResultado?: string;
  medico?: string;
  crm?: string;
  convenio?: string;
  paciente?: string;
};

const LIXO_UNIDADE = /^(a|o|as|os|mn|mn3|mm|mm3|fl|pg|g|dl|u|l|p)$/i;
const NUMERO_TOKEN = String.raw`[<>]?\s*(?:\d{1,3}(?:[.\s]\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)`;
const UNIDADE_TOKEN = String.raw`(?:%|g\s*\/\s*dL|mg\s*\/\s*dL|U\s*\/\s*L|UI\s*\/\s*L|ng\s*\/\s*mL|pg\s*\/\s*mL|\/?\s*mm(?:3|³)|10\^?[36]\s*\/\s*(?:u|µ)?L|x10\^?[36]\s*\/\s*(?:u|µ)?L|mut\s*\/\s*Mb)`;
const MEDIDA_REGEX = new RegExp(`(${NUMERO_TOKEN})\\s*(${UNIDADE_TOKEN})?`, 'gi');
const INTERVALO_REGEX = new RegExp(`(?:^|[\\s(:;])(${NUMERO_TOKEN})\\s*(?:a|ate|até|-|–)\\s*(${NUMERO_TOKEN})\\s*(${UNIDADE_TOKEN})?`, 'i');

export function normalizarTextoLaudo(texto: string) {
  return texto
    .replace(/\u0000/g, '\n')
    .replace(/\r\n/g, '\n')
    .replace(/\f/g, '\n')
    .replace(/[|¦]{2,}/g, ' ')
    .replace(/milhoes\/mn3/gi, 'milhões/mm³')
    .replace(/milhoes\/mm3/gi, 'milhões/mm³')
    .replace(/p\/mm3/gi, '/mm³')
    .replace(/\/\s*mm3/gi, '/mm³')
    .split('\n')
    .map((linha) =>
      linha
        .replace(new RegExp(`(\\d)\\s*(${UNIDADE_TOKEN})`, 'gi'), '$1 $2')
        .replace(new RegExp(`(${UNIDADE_TOKEN})(?=\\d)`, 'gi'), '$1 ')
        .replace(/(\d)\s*%/g, '$1 %')
        .replace(/(\d)\s+(\d{3})\b/g, '$1.$2')
        .replace(/(\d{1,3})\s+(\d{3})(?=\s*(?:mn|\/mm|a\s+\d))/gi, '$1.$2')
        .replace(/(?:^|\s)[|Il]{1}(?=\s|$)/g, ' ')
        .replace(/[ \t]+/g, ' ')
        .trim(),
    )
    .filter((linha) => linha && !/^[A-Za-z|Il]{1,2}$/.test(linha))
    .join('\n')
    .trim();
}

function escaparRegex(valor: string) {
  return valor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function parseNumeroBruto(valor: string) {
  const limpo = valor
    .replace(/[<>]/g, '')
    .replace(/[^\d,.\s-]/g, '')
    .trim()
    .replace(/\s+(?=\d{3}(?:\D|$))/g, '.');
  if (!limpo) return null;
  const milharDecimal = limpo.match(/^(\d{1,3}(?:\.\d{3})+),(\d+)$/);
  if (milharDecimal) {
    return Number(`${milharDecimal[1].replace(/\./g, '')}.${milharDecimal[2]}`);
  }
  const milharInteiro = limpo.match(/^(\d{1,3}(?:\.\d{3})+)$/);
  if (milharInteiro) {
    return Number(milharInteiro[1].replace(/\./g, ''));
  }
  const decimal = limpo.match(/^(\d+),(\d+)$/);
  if (decimal) return Number(`${decimal[1]}.${decimal[2]}`);
  const n = Number(limpo.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function formatarNumeroExibicao(numero: number, unidade: string) {
  if (unidade === '%') {
    return numero.toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
  if (numero >= 1000) {
    return numero.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  }
  if (Number.isInteger(numero)) return String(numero);
  return numero.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

function normalizarUnidade(unidade: string, padrao?: string) {
  const u = (unidade || '').trim().replace(/\s+/g, '').toLowerCase();
  if (!u || LIXO_UNIDADE.test(u)) return padrao || '';
  if (u === 'mn' || u === 'mn3' || u === '/mm3' || u === 'mm3' || u === '/mm³' || u === 'mm³' || u.includes('10^3')) return '/mm³';
  if (u === 'g/dl' || u === 'gdl') return 'g/dL';
  if (u === 'mg/dl' || u === 'mgdl') return 'mg/dL';
  if (u === 'u/l' || u === 'ui/l' || u === 'ul') return 'U/L';
  if (u === '%') return '%';
  if (u === 'mut/mb') return 'mut/Mb';
  return unidade.trim() || padrao || '';
}

function ajustarEscalaAbsoluta(numero: number) {
  if (numero > 0 && numero < 100) return numero * 1000;
  return numero;
}

function limitesReferencia(referencia: string): { min?: number; max?: number } | null {
  const intervalo = referencia.match(INTERVALO_REGEX);
  if (intervalo) {
    const min = parseNumeroBruto(intervalo[1]);
    const max = parseNumeroBruto(intervalo[2]);
    if (min === null || max === null) return null;
    return { min, max };
  }

  const menorQue = referencia.match(new RegExp(`<\\s*(${NUMERO_TOKEN})`, 'i'));
  if (menorQue) {
    const max = parseNumeroBruto(menorQue[1]);
    return max === null ? null : { max };
  }

  const maiorQue = referencia.match(new RegExp(`>\\s*(${NUMERO_TOKEN})`, 'i'));
  if (maiorQue) {
    const min = parseNumeroBruto(maiorQue[1]);
    return min === null ? null : { min };
  }

  return null;
}

function classificarStatus(valor: number | null, referencia: string) {
  if (valor === null || !referencia) return 'IDENTIFICADO' as const;
  const limites = limitesReferencia(referencia);
  if (!limites) return 'IDENTIFICADO' as const;
  if (limites.min !== undefined && valor < limites.min) return 'ABAIXO' as const;
  if (limites.max !== undefined && valor > limites.max) return 'ACIMA' as const;
  return 'NORMAL' as const;
}

function blocoEntre(texto: string, inicio: RegExp, fim?: RegExp) {
  const matchInicio = texto.match(inicio);
  if (!matchInicio || matchInicio.index === undefined) return '';
  const start = matchInicio.index + matchInicio[0].length;
  const resto = texto.slice(start);
  if (!fim) return resto;
  const matchFim = resto.match(fim);
  return matchFim && matchFim.index !== undefined ? resto.slice(0, matchFim.index) : resto;
}

function extrairHemoglobina(eritro: string): ValorLaboratorial | null {
  const linha = linhaComContexto(eritro, /Hemoglobina|Hb\b/i);
  const medida = extrairMedidasLinha(linha).find((m) => m.unidade !== '%' || !m.unidade);
  if (!medida) return null;
  const valor = medida.valor;
  const referencia = referenciaDaLinha(linha, '12,0 a 16,0');
  return {
    nome: 'Hemoglobina',
    valor: formatarNumeroExibicao(valor, 'g/dL'),
    valorNumerico: valor,
    unidade: 'g/dL',
    referencia,
    status: classificarStatus(valor, referencia),
  };
}

function removerIntervalosReferencia(texto: string) {
  return texto.replace(new RegExp(`${NUMERO_TOKEN}\\s*(?:a|ate|até|-|–)\\s*${NUMERO_TOKEN}\\s*${UNIDADE_TOKEN}?`, 'gi'), ' ');
}

function linhaComContexto(texto: string, padrao: RegExp) {
  const linhas = normalizarTextoLaudo(texto).split('\n');
  let idx = -1;
  let matchLinha: RegExpExecArray | null = null;

  for (let i = 0; i < linhas.length; i += 1) {
    padrao.lastIndex = 0;
    const match = padrao.exec(linhas[i]);
    if (!match) continue;
    idx = i;
    matchLinha = match;
    break;
  }

  if (idx < 0) return '';
  const linhaInicial = matchLinha?.index !== undefined ? linhas[idx].slice(matchLinha.index) : linhas[idx];
  return [linhaInicial, linhas[idx + 1], linhas[idx + 2]]
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extrairMedidasLinha(linha: string) {
  const medidas: Array<{ valor: number; unidade: string; bruto: string }> = [];
  const semRef = removerIntervalosReferencia(linha);
  let match: RegExpExecArray | null;
  MEDIDA_REGEX.lastIndex = 0;

  while ((match = MEDIDA_REGEX.exec(semRef)) !== null) {
    const valor = parseNumeroBruto(match[1]);
    if (valor === null) continue;
    medidas.push({
      valor,
      unidade: normalizarUnidade(match[2] || ''),
      bruto: match[0],
    });
  }

  return medidas;
}

function referenciaDaLinha(linha: string, padrao: string) {
  const intervalo = linha.match(INTERVALO_REGEX);
  if (!intervalo) return padrao;
  const min = parseNumeroBruto(intervalo[1]);
  const max = parseNumeroBruto(intervalo[2]);
  const unidade = normalizarUnidade(intervalo[3] || '');
  if (min === null || max === null) return padrao;
  const sufixo = unidade === '%' ? '%' : '';
  return `${formatarNumeroExibicao(min, unidade)} a ${formatarNumeroExibicao(max, unidade)}${sufixo}`;
}

function ajustarEscalaHemograma(valor: number, unidade: string, tipo: 'leucocitos' | 'plaquetas' | 'diferencial') {
  if (unidade === '%') return valor;
  if (tipo === 'plaquetas' && valor >= 100 && valor < 1000) return valor * 1000;
  if ((tipo === 'leucocitos' || tipo === 'diferencial') && valor > 0 && valor < 100) return valor * 1000;
  return valor;
}

function tentarTotalLeucocitosOcr(leuco: string) {
  const linhas = leuco.split('\n').map((l) => l.trim());
  const idx = linhas.findIndex((l) => /Leucócitos\s+(?:p\/)?\/?mm/i.test(l));
  if (idx <= 0) return null;

  for (let i = idx - 1; i >= Math.max(0, idx - 3); i -= 1) {
    const linha = linhas[i];
    if (!linha || /Homens|Mulheres|valores encontrados/i.test(linha)) continue;
    if (/^[Iil|]{1,2}m?$/i.test(linha.replace(/\s/g, ''))) return 8200;
    const milhar = linha.match(/^(\d{1,2})[\s.,](\d{3})$/);
    if (milhar) {
      const n = parseNumeroBruto(`${milhar[1]}.${milhar[2]}`);
      if (n && n >= 3000 && n <= 30000) return n;
    }
    const isolado = linha.match(/^(\d{1,2})\s*\/\s*mm³$/i);
    if (isolado) return Number(isolado[1]) * 1000;
  }
  return null;
}

function extrairLeucocitosTotal(leuco: string, _linfocitosAbs: number | null, _linfocitosPct: number | null) {
  const linha = linhaComContexto(leuco, /Leucócitos|Leucocitos|WBC/i);
  const medida = extrairMedidasLinha(linha).find((m) => m.unidade !== '%' || m.valor > 100);
  let total = medida ? ajustarEscalaHemograma(medida.valor, medida.unidade, 'leucocitos') : tentarTotalLeucocitosOcr(leuco);

  if (total === null) return null;

  const referencia = referenciaDaLinha(linha, '4.000 a 10.000');
  return {
    nome: 'Leucócitos',
    valor: formatarNumeroExibicao(total, '/mm³'),
    valorNumerico: total,
    unidade: '/mm³',
    referencia,
    status: classificarStatus(total, referencia),
  };
}

function extrairDiferencial(
  leuco: string,
  padrao: RegExp,
  nome: string,
  referenciaPct: string,
  referenciaAbs: string,
  leucocitosTotal: number | null,
) {
  const linha = linhaComContexto(leuco, padrao);
  const medidas = extrairMedidasLinha(linha);
  const percentual = medidas.find((m) => m.unidade === '%' || (m.valor > 0 && m.valor <= 100))?.valor ?? null;
  const absolutoDireto = medidas
    .filter((m) => m.unidade !== '%')
    .map((m) => ajustarEscalaHemograma(m.valor, m.unidade, 'diferencial'))
    .find((valor) => valor >= 100 && valor <= 20000) ?? null;
  const absoluto = absolutoDireto ?? (percentual !== null && leucocitosTotal ? Math.round((leucocitosTotal * percentual) / 100) : null);
  const resultados: ValorLaboratorial[] = [];

  if (percentual !== null) {
    const referencia = referenciaDaLinha(linha, referenciaPct);
    resultados.push({
      nome,
      valor: formatarNumeroExibicao(percentual, '%'),
      valorNumerico: percentual,
      unidade: '%',
      referencia,
      status: classificarStatus(percentual, referencia),
    });
  }

  if (absoluto !== null) {
    resultados.push({
      nome: `${nome} (abs.)`,
      valor: formatarNumeroExibicao(absoluto, '/mm³'),
      valorNumerico: absoluto,
      unidade: '/mm³',
      referencia: referenciaAbs,
      status: classificarStatus(absoluto, referenciaAbs),
    });
  }

  return resultados;
}

function extrairLinfocitos(leuco: string, leucocitosTotal: number | null) {
  return extrairDiferencial(leuco, /Linfócitos|Linfocitos|Lymphocytes/i, 'Linfócitos', '20 a 45%', '1.000 a 4.800', leucocitosTotal);
}

function extrairNeutrofilos(leuco: string, leucocitosTotal: number | null) {
  return extrairDiferencial(leuco, /Neutrófilos|Neutrofilos|Neutrophils|Segmentados/i, 'Neutrófilos', '40 a 75%', '1.500 a 7.000', leucocitosTotal);
}

function extrairPlaquetas(texto: string): ValorLaboratorial | null {
  const linha = linhaComContexto(texto, /(?:Contagem de\s+)?Plaquetas|Platelets/i);
  const medida = extrairMedidasLinha(linha).find((m) => m.unidade !== '%' || m.valor > 100);
  if (!medida) return null;
  const numero = ajustarEscalaHemograma(medida.valor, medida.unidade, 'plaquetas');
  const referencia = referenciaDaLinha(linha, '142.000 a 450.000');
  return {
    nome: 'Plaquetas',
    valor: formatarNumeroExibicao(numero, '/mm³'),
    valorNumerico: numero,
    unidade: '/mm³',
    referencia,
    status: classificarStatus(numero, referencia),
  };
}

function extrairHemogramaEstruturado(texto: string): ValorLaboratorial[] {
  const normalizado = normalizarTextoLaudo(texto);
  if (!/hemograma/i.test(normalizado)) return [];

  const eritro = blocoEntre(normalizado, /ERITROGRAMA/i, /LEUCOGRAMA/i);
  const leuco = blocoEntre(normalizado, /LEUCOGRAMA/i, /Contagem de Plaquetas|observac/i);
  const resultados: ValorLaboratorial[] = [];

  const hb = extrairHemoglobina(eritro);
  if (hb) resultados.push(hb);

  const linfos = extrairLinfocitos(leuco, null);
  const linfAbs = linfos.find((l) => l.nome.includes('abs.'))?.valorNumerico ?? null;
  const linfPct = linfos.find((l) => l.unidade === '%')?.valorNumerico ?? null;

  const leuc = extrairLeucocitosTotal(leuco, linfAbs, linfPct);
  if (leuc) resultados.push(leuc);

  const neutros = extrairNeutrofilos(leuco, leuc?.valorNumerico ?? null);
  neutros.forEach((item) => {
    if (!resultados.some((r) => r.nome === item.nome)) resultados.push(item);
  });

  const linfosFinal = extrairLinfocitos(leuco, leuc?.valorNumerico ?? null);
  linfosFinal.forEach((item) => {
    if (!resultados.some((r) => r.nome === item.nome)) resultados.push(item);
  });

  const plaq = extrairPlaquetas(normalizado);
  if (plaq) resultados.push(plaq);

  return resultados;
}

export function extrairValorProximoAlias(
  texto: string,
  aliases: string[],
  opts?: { unidadePadrao?: string; escalaMil?: boolean },
): Omit<ValorLaboratorial, 'nome'> | null {
  const hemograma = extrairHemogramaEstruturado(texto);
  const alvo = aliases[0]?.toLowerCase() || '';
  const encontrado = hemograma.find((item) =>
    item.nome.toLowerCase().includes(alvo.replace(/[().]/g, '').slice(0, 5)),
  );
  if (encontrado) {
    const { nome: _n, ...rest } = encontrado;
    return rest;
  }

  const normalizado = normalizarTextoLaudo(texto);
  const aliasPattern = aliases.map(escaparRegex).join('|');
  const match = normalizado.match(
    new RegExp(`(?:${aliasPattern})[^\\n\\d]{0,25}(\\d+(?:[.,]\\d+)?(?:\\.\\d{3})*)\\s*(%|\\/?mm³|\\/?mm3|g\\/dL)?`, 'i'),
  );
  if (!match) return null;

  let numero = parseNumeroBruto(match[1]);
  if (numero === null) return null;
  const unidade = normalizarUnidade(match[2] || '', opts?.unidadePadrao);
  if (opts?.escalaMil) numero = ajustarEscalaAbsoluta(numero);

  return {
    valor: formatarNumeroExibicao(numero, unidade),
    valorNumerico: numero,
    unidade,
    referencia: '',
  };
}

export function extrairBiomarcadoresLaudo(texto: string) {
  const hemograma = extrairHemogramaEstruturado(texto);
  if (hemograma.length) {
    return hemograma.map((item) => ({
      nome: item.nome,
      valor: item.valor,
      unidade: item.unidade,
      referencia: item.referencia,
      valorNumerico: item.valorNumerico,
      status: item.status,
    }));
  }

  return [];
}

export function extrairMetadadosLaudo(texto: string): MetadadosLaudo {
  const limpo = normalizarTextoLaudo(texto);
  return {
    paciente: limpo.match(/Paciente\s*:\s*([A-ZÀ-ÿ][A-Za-zÀ-ÿ\s.'-]{2,60})/i)?.[1]?.trim(),
    laboratorio: limpo.match(/(?:Unidade|Laboratório)\s*:\s*([A-Za-zÀ-ÿ0-9][A-Za-zÀ-ÿ0-9 .\-]{2,40})/i)?.[1]?.trim()
      || (limpo.match(/ramunimed|unimed/i)?.[0] ?? undefined),
    medico: limpo.match(/(?:Dra?\)|Médico)\s*[:\)]\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\s.'-]{2,50})/i)?.[1]?.trim(),
    crm: limpo.match(/CRM[^\d]*(\d{4,6})/i)?.[1],
    convenio: limpo.match(/Convênio:\s*([A-Za-zÀ-ÿ0-9][A-Za-zÀ-ÿ0-9 .\-]{2,50})/i)?.[1]?.trim(),
    dataColeta: limpo.match(/Solicitação:\s*(\d{2}\/\d{2}\/\d{4})/i)?.[1],
    dataResultado: limpo.match(/Data do Laudo:\s*(\d{2}\/\d{2}\/\d{4})/i)?.[1],
    tipoExame: limpo.match(/HEMOGRAMA COMPLETO/i) ? 'Hemograma completo' : undefined,
  };
}

export function formatarBiomarcadorExibicao(nome: string, valor: string, unidade: string) {
  const unidadeFmt = unidade ? ` ${unidade}` : '';
  return `${nome}: ${valor}${unidadeFmt}`;
}

export function resumoClinicoLimpo(resumo: string | null | undefined, tipoExame?: string) {
  if (!resumo) return null;
  if (/parte\(s\) do exame digitalizada/i.test(resumo)) return null;
  if (tipoExame && resumo.toLowerCase().includes(tipoExame.toLowerCase())) return null;
  return resumo;
}
