import { arquivoExameSuportado, ehDocxExame, extensaoArquivoNome } from '../constants/examFileFormats';
import { classifyMedicalExam, type ClassificacaoExameMedicoApi } from './api';
import { extrairBiomarcadoresLaudo, extrairMetadadosLaudo, extrairValorProximoAlias, normalizarTextoLaudo, resumoClinicoLimpo } from './labReportParser';
import { CATALOGO_EXAMES } from './examCatalog';

export const AVISO_ARQUIVO_INVALIDO = `⚠️ Este arquivo não parece ser um exame médico.
Nenhum dado clínico foi identificado no documento enviado.
Por favor, envie um exame válido (laboratorial, de imagem ou molecular).`;

export type CategoriaClinica = 'Laboratoriais' | 'Moleculares' | 'Imagem';
export type CriticidadeClinica = 'critico' | 'atencao' | 'estavel';
export type TipoDocumentoClinico = 'imagem' | 'laboratorio' | 'laudo' | 'outro';

export type BiomarcadorClinico = {
  nome: string;
  valor: string;
  unidade: string;
  referencia: string;
  criticidade: CriticidadeClinica;
  referencia_min?: number;
  referencia_max?: number;
  status?: 'ABAIXO' | 'ACIMA' | 'NORMAL' | 'IDENTIFICADO';
  critico?: boolean;
  exame_codigo?: string;
  exame_nome?: string;
  secao_categoria?: string;
};

export type AchadoClinico = {
  descricao: string;
  criticidade: CriticidadeClinica;
  origem?: string;
};

export type ItemSecaoDigitalizada = {
  nome: string;
  valor: string;
  unidade: string;
  referencia?: string;
  status?: string;
  critico?: boolean;
};

/** Uma parte do exame digitalizada (ex.: LDH, PET-CT, hemograma). */
export type SecaoDigitalizada = {
  codigo: string;
  nome: string;
  categoria: string;
  detectado: boolean;
  itens: ItemSecaoDigitalizada[];
};

export type ProcessamentoClinicoValido = {
  valido: true;
  tipoExame: string;
  categoria: CategoriaClinica;
  documentType: TipoDocumentoClinico;
  extractedText: string;
  structuredData: Record<string, unknown>;
  biomarcadores: BiomarcadorClinico[];
  secoesDigitalizadas: SecaoDigitalizada[];
  criticalFindings: AchadoClinico[];
  clinicalSummary: string;
  ocrVersion: string;
  sinaisValidacao: string[];
};

export type ProcessamentoClinicoInvalido = {
  valido: false;
  aviso: string;
  motivo: string;
  mimeType: string;
  extensao: string;
  extractedText: string;
};

export type ProcessamentoProgresso = {
  etapa: 'extracao' | 'ocr' | 'validacao' | 'classificacao';
  mensagem: string;
  percentual?: number;
};

type FonteTexto = 'nativo' | 'ocr' | 'misto';

type TextoExtraido = {
  texto: string;
  dicom: boolean;
  extensao: string;
  fonte: FonteTexto;
  paginasOcr?: number;
};

const OCR_VERSION = 'pdfjs-text-tesseract-por-eng-v2';

type ClassificacaoExame = {
  tipoExame: string;
  categoria: CategoriaClinica;
};

type SecaoLaudoEstruturado = {
  codigo: string;
  titulo: string;
  texto?: string[];
  itens?: Array<{ rotulo: string; valor: string; status?: string }>;
};

type RiscoClinicoDocumento = {
  nivel: 0 | 1 | 2 | 3;
  statusPaciente: 'estavel' | 'monitoramento' | 'risco-biologico' | 'critico';
  rotulo: string;
  resumo: string;
  justificativas: string[];
  recomendacao: string;
};

type DefinicaoBiomarcador = {
  nome: string;
  aliases: string[];
  unidade?: string;
  referencia?: string;
  referenciaMin?: number;
  referenciaMax?: number;
  criticidade: CriticidadeClinica;
};

const TAMANHO_AMOSTRA_BYTES = 2 * 1024 * 1024;
const MIN_TEXTO_CLINICO_CHARS = 24;
const MIN_LETRAS_RATIO = 0.35;

const unidadesMedicas = /(?:\d+(?:[,.]\d+)?\s*(?:mg\/dL|g\/dL|U\/L|UI\/L|mmol\/L|ng\/mL|pg\/mL|mL\/min|mm3|\/mm3|10\^3\/uL|10\^6\/uL|x10\^3\/uL|x10\^6\/uL|mut\/Mb|cm|mm)\b|\d+(?:[,.]\d+)?\s*%)/i;
const termosClinicos = /\b(?:hemograma|laudo|resultado|resultados|patient|paciente|specimen|amostra|coleta|laboratorio|laboratório|hospital|oncologia|biopsia|biópsia|tomografia|pet\s*-?\s*ct|dicom|ressonancia|ressonância|imunohistoquimica|imuno-histoquimica|patologia|hematologia|bioquimica|bioquímica|crm|crf|leucocitos|leucócitos|hemoglobina|hematocrito|plaquetas|linfocitos|linfócitos|neutrofilos|neutrófilos|ldh|tgo|tgp|ast|alt|bilirrubina|amilase|lipase|pd\s*-?\s*l1|ctdna|tmb)\b/i;
const estruturaRelatorio = /(?:crm|crf|cnpj|laborat[óo]rio|hospital|cl[ií]nica|material|m[ée]todo|resultado|refer[êe]ncia|valor\s+de\s+refer[êe]ncia|data\s+da\s+coleta|data\s+do\s+resultado)/i;

const TERMOS_CURTOS = new Set(['ast', 'alt', 'ldh', 'tgo', 'tgp', 'ct', 'crm', 'crf', 'cbc', 'ngs', 'tmb', 'suv', 'fdg', 'hb', 'wbc']);

const definicoesBiomarcadores: DefinicaoBiomarcador[] = [
  { nome: 'Hemoglobina', aliases: ['hemoglobina', 'hb'], unidade: 'g/dL', referencia: '12.0 - 16.0', referenciaMin: 12, referenciaMax: 16, criticidade: 'critico' },
  { nome: 'Leucócitos', aliases: ['leucocitos', 'leucócitos', 'wbc'], unidade: '/mm3', referencia: '4000 - 11000', referenciaMin: 4000, referenciaMax: 11000, criticidade: 'atencao' },
  { nome: 'Neutrófilos', aliases: ['neutrofilos', 'neutrófilos', 'neutrophils'], unidade: '/mm3', referencia: '> 1500', referenciaMin: 1500, criticidade: 'atencao' },
  { nome: 'Linfócitos', aliases: ['linfocitos', 'linfócitos', 'lymphocytes'], unidade: '/mm3', referencia: '> 1000', referenciaMin: 1000, criticidade: 'critico' },
  { nome: 'Plaquetas', aliases: ['plaquetas', 'platelets'], unidade: '/mm3', referencia: '150000 - 450000', referenciaMin: 150000, referenciaMax: 450000, criticidade: 'atencao' },
  { nome: 'LDH', aliases: ['ldh', 'lactato desidrogenase', 'desidrogenase lactica'], unidade: 'U/L', referencia: '< 250', referenciaMax: 250, criticidade: 'critico' },
  { nome: 'TGO (AST)', aliases: ['tgo', 'ast', 'aspartato aminotransferase'], unidade: 'U/L', referencia: '< 40', referenciaMax: 40, criticidade: 'atencao' },
  { nome: 'TGP (ALT)', aliases: ['tgp', 'alt', 'alanina aminotransferase'], unidade: 'U/L', referencia: '< 40', referenciaMax: 40, criticidade: 'atencao' },
  { nome: 'Bilirrubinas', aliases: ['bilirrubina', 'bilirrubinas', 'bilirrubina total'], unidade: 'mg/dL', referencia: '< 1.2', referenciaMax: 1.2, criticidade: 'atencao' },
  { nome: 'Amilase', aliases: ['amilase'], unidade: 'U/L', referencia: 'Conforme laudo', criticidade: 'atencao' },
  { nome: 'Lipase', aliases: ['lipase'], unidade: 'U/L', referencia: 'Conforme laudo', criticidade: 'atencao' },
  { nome: 'PD-L1', aliases: ['pdl1', 'pd l1', 'pd-l1'], unidade: '%', referencia: '> 50% positivo', referenciaMin: 50, criticidade: 'critico' },
  { nome: 'ctDNA', aliases: ['ctdna', 'ct dna', 'biopsia liquida', 'biópsia líquida'], referencia: 'Conforme laudo molecular', criticidade: 'critico' },
  { nome: 'TMB', aliases: ['tmb', 'carga mutacional tumoral', 'tumor mutational burden'], unidade: 'mut/Mb', referencia: 'Conforme laudo molecular', criticidade: 'atencao' },
  { nome: 'Farmacogenômica', aliases: ['farmacogenomica', 'farmacogenômica', 'pharmacogenomics'], referencia: 'Conforme laudo', criticidade: 'estavel' },
];

function extensaoArquivo(file: File) {
  return extensaoArquivoNome(file.name);
}

function decodificarEntidadesXml(valor: string) {
  return valor
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extrairTextoWordXml(xml: string) {
  const paragrafos = xml.split(/<\/w:p>/i)
    .map((paragrafo) => {
      const fragmentos = Array.from(paragrafo.matchAll(/<w:t[^>]*>([^<]+)<\/w:t>/g))
        .map((match) => decodificarEntidadesXml(match[1]))
        .filter(Boolean);
      return textoLegivel(fragmentos.join(''));
    })
    .filter(Boolean);

  return limparTextoExtraido(paragrafos.join('\n'));
}

async function extrairTextoDocx(bytes: Uint8Array) {
  try {
    const { unzipSync, strFromU8 } = await import('fflate');
    const arquivos = unzipSync(bytes);
    const partes = Object.entries(arquivos)
      .filter(([nome]) =>
        /^word\/(?:document|header\d*|footer\d*|footnotes|endnotes)\.xml$/i.test(nome),
      )
      .map(([, conteudo]) => extrairTextoWordXml(strFromU8(conteudo)))
      .filter(Boolean);

    if (partes.length) return limparTextoExtraido(partes.join('\n'));
  } catch (erro) {
    console.warn('[clinical-document] Falha ao descompactar DOCX; tentando leitura textual simples', erro);
  }

  const bruto = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  const fragmentos = Array.from(bruto.matchAll(/<w:t[^>]*>([^<]+)<\/w:t>/g))
    .map((match) => textoLegivel(decodificarEntidadesXml(match[1])))
    .filter(Boolean);
  return limparTextoExtraido(fragmentos.join(' '));
}

function normalizarTexto(valor: string) {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function limparTextoExtraido(texto: string) {
  return texto
    .split('\u0000').join(' ')
    .replace(/\\r|\\n/g, ' ')
    .replace(/[^\S\r\n]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function possuiAssinaturaDicom(bytes: Uint8Array) {
  return bytes.length > 132 && bytes[128] === 68 && bytes[129] === 73 && bytes[130] === 67 && bytes[131] === 77;
}

function decodificarHexPdf(hex: string) {
  const limpo = hex.replace(/\s/g, '');
  let saida = '';
  for (let i = 0; i + 1 < limpo.length; i += 2) {
    const code = Number.parseInt(limpo.slice(i, i + 2), 16);
    if (!Number.isFinite(code)) continue;
    if ((code >= 32 && code <= 126) || code === 10 || code === 13) saida += String.fromCharCode(code);
  }
  return saida;
}

function textoLegivel(valor: string) {
  const limpo = valor.replace(/[^\x20-\x7EÀ-ÿ\n\r]/g, ' ').replace(/\s+/g, ' ').trim();
  if (limpo.length < 3) return '';
  const letras = (limpo.match(/[A-Za-zÀ-ÿ]/g) || []).length;
  if (letras / limpo.length < MIN_LETRAS_RATIO) return '';
  return limpo;
}

function extrairStringsPdfParenteses(textoBruto: string) {
  return Array.from(textoBruto.matchAll(/\(([^()\\]{2,})\)/g))
    .map((match) => match[1].replace(/\\\(|\\\)/g, '').replace(/\\r|\\n/g, ' '))
    .map(textoLegivel)
    .filter(Boolean);
}

function extrairStringsPdfHex(textoBruto: string) {
  return Array.from(textoBruto.matchAll(/<([0-9A-Fa-f\s]{8,})>/g))
    .map((match) => textoLegivel(decodificarHexPdf(match[1])))
    .filter(Boolean);
}

function extrairMetadadosPdf(textoBruto: string) {
  return Array.from(textoBruto.matchAll(/\/(?:Title|Subject|Keywords|Author)\s*\(([^)]+)\)/gi))
    .map((match) => textoLegivel(match[1]))
    .filter(Boolean);
}

function extrairTextoPdf(bytes: Uint8Array) {
  const textoBruto = new TextDecoder('latin1').decode(bytes);
  const partes = [
    ...extrairStringsPdfParenteses(textoBruto),
    ...extrairStringsPdfHex(textoBruto),
    ...extrairMetadadosPdf(textoBruto),
  ];
  const unicos = [...new Set(partes)];
  return limparTextoExtraido(unicos.join(' '));
}

function escaparRegex(valor: string) {
  return valor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function contemTermoClinico(textoNormalizado: string, termo: string) {
  const alvo = normalizarTexto(termo);
  if (!alvo) return false;
  if (TERMOS_CURTOS.has(alvo)) {
    return new RegExp(`(?:^|[^a-z0-9])${escaparRegex(alvo)}(?:[^a-z0-9]|$)`).test(textoNormalizado);
  }
  if (alvo.includes(' ')) {
    return textoNormalizado.includes(alvo);
  }
  return new RegExp(`(?:^|[^a-z0-9])${escaparRegex(alvo)}(?:[^a-z0-9]|$)`).test(textoNormalizado);
}

function pontuarTermos(textoNormalizado: string, termos: string[], pesos?: Record<string, number>) {
  return termos.reduce((total, termo) => {
    if (!contemTermoClinico(textoNormalizado, termo)) return total;
    return total + (pesos?.[termo] ?? 1);
  }, 0);
}

function categoriaCatalogoParaClinica(categoria: string): CategoriaClinica {
  if (categoria === 'Imagem') return 'Imagem';
  if (categoria === 'Molecular') return 'Moleculares';
  return 'Laboratoriais';
}

function exameCatalogoPorTipo(tipoExame: string, categoria?: CategoriaClinica) {
  const tipo = normalizarTexto(tipoExame);
  if (!tipo || tipo === 'laudo medico' || tipo === 'nao identificado') return null;

  return CATALOGO_EXAMES.find((exame) => {
    const categoriaClinica = categoriaCatalogoParaClinica(exame.categoria);
    if (categoria && categoriaClinica !== categoria) return false;
    const candidatos = [exame.codigo, exame.nome, ...exame.aliases].map(normalizarTexto);
    return candidatos.some((candidato) => candidato === tipo || tipo.includes(candidato) || candidato.includes(tipo));
  }) || null;
}

function classificacaoSuportada(classificacao: ClassificacaoExame) {
  return Boolean(exameCatalogoPorTipo(classificacao.tipoExame, classificacao.categoria));
}

function textoClinicoSuficiente(texto: string) {
  const limpo = limparTextoExtraido(texto);
  if (limpo.length < MIN_TEXTO_CLINICO_CHARS) return false;
  const letras = (limpo.match(/[A-Za-zÀ-ÿ]/g) || []).length;
  return letras / limpo.length >= MIN_LETRAS_RATIO;
}

function mapProgressoOcr(
  onProgress: ((progresso: ProcessamentoProgresso) => void) | undefined,
): (progresso: import('./medicalOcr').OcrProgresso) => void {
  return (ocr) => {
    onProgress?.({
      etapa: 'ocr',
      mensagem: ocr.mensagem,
      percentual: ocr.percentual,
    });
  };
}

async function aplicarOcrSeNecessario(
  file: File,
  textoNativo: string,
  tipo: 'pdf' | 'imagem',
  onProgress?: (progresso: ProcessamentoProgresso) => void,
): Promise<{ texto: string; fonte: FonteTexto; paginasOcr?: number }> {
  const nativoUtil = textoClinicoSuficiente(textoNativo);
  if (nativoUtil) {
    return { texto: textoNativo, fonte: 'nativo' };
  }

  const { ocrPdfEscaneado, ocrImagem } = await import('./medicalOcr');
  const reportar = mapProgressoOcr(onProgress);

  try {
    const resultado = tipo === 'pdf'
      ? await ocrPdfEscaneado(file, reportar)
      : await ocrImagem(file, reportar);

    if (!resultado.texto) {
      return { texto: textoNativo, fonte: 'nativo', paginasOcr: resultado.paginasProcessadas };
    }

    const combinado = limparTextoExtraido([textoNativo, resultado.texto].filter(Boolean).join('\n\n'));
    const fonte: FonteTexto = textoNativo.trim() ? 'misto' : 'ocr';

    return {
      texto: combinado,
      fonte,
      paginasOcr: resultado.paginasProcessadas,
    };
  } catch (erro) {
    console.warn('[clinical-document] Falha no OCR', {
      fileName: file.name,
      erro: erro instanceof Error ? erro.message : erro,
    });
    return { texto: textoNativo, fonte: 'nativo' };
  }
}

async function extrairTextoArquivo(
  file: File,
  onProgress?: (progresso: ProcessamentoProgresso) => void,
): Promise<TextoExtraido> {
  const extensao = extensaoArquivo(file);
  const amostra = await file.slice(0, TAMANHO_AMOSTRA_BYTES).arrayBuffer();
  const bytes = new Uint8Array(amostra);
  const dicom = possuiAssinaturaDicom(bytes);
  const ehPdf = file.type === 'application/pdf' || extensao === 'pdf';
  const ehTexto = ['csv', 'txt', 'tsv'].includes(extensao) || file.type.startsWith('text/');

  onProgress?.({ etapa: 'extracao', mensagem: 'Extraindo conteúdo do arquivo…' });

  if (dicom) {
    return {
      texto: limparTextoExtraido(`DICOM ${file.name} metadados DICOM identificados`),
      dicom,
      extensao,
      fonte: 'nativo',
    };
  }

  if (file.type.startsWith('image/') || ['tif', 'tiff', 'bmp', 'webp', 'gif'].includes(extensao)) {
    const { texto, fonte, paginasOcr } = await aplicarOcrSeNecessario(file, '', 'imagem', onProgress);
    return { texto, dicom: false, extensao, fonte, paginasOcr };
  }

  if (ehDocxExame(file) || extensao === 'docx' || extensao === 'doc') {
    const textoDocx = await extrairTextoDocx(bytes);
    if (textoClinicoSuficiente(textoDocx)) {
      return { texto: textoDocx, dicom: false, extensao, fonte: 'nativo' };
    }
    return { texto: textoDocx, dicom: false, extensao, fonte: 'nativo' };
  }

  if (ehPdf) {
    let textoNativo = '';
    try {
      const { extrairTextoPdfNativo } = await import('./medicalOcr');
      const resultadoPdf = await extrairTextoPdfNativo(file, mapProgressoOcr(onProgress));
      textoNativo = resultadoPdf.texto;
    } catch (erro) {
      console.warn('[clinical-document] Falha na camada de texto do PDF; tentando extração legada', {
        fileName: file.name,
        erro: erro instanceof Error ? erro.message : erro,
      });
      textoNativo = extrairTextoPdf(bytes);
    }
    const { texto, fonte, paginasOcr } = await aplicarOcrSeNecessario(file, textoNativo, 'pdf', onProgress);
    return { texto, dicom: false, extensao, fonte, paginasOcr };
  }

  if (ehTexto) {
    const texto = limparTextoExtraido(new TextDecoder('utf-8', { fatal: false }).decode(bytes));
    return { texto, dicom: false, extensao, fonte: 'nativo' };
  }

  const texto = limparTextoExtraido(new TextDecoder('utf-8', { fatal: false }).decode(bytes));
  return { texto: textoLegivel(texto) || texto.slice(0, 5000), dicom: false, extensao, fonte: 'nativo' };
}

function evidenciaPetCt(texto: string) {
  const n = normalizarTexto(texto);
  return pontuarTermos(n, ['pet-ct', 'pet ct', 'petct', 'pet scan', 'pet/ct', 'fdg', 'suv max', 'suvmax'], {
    'pet-ct': 4,
    petct: 4,
    'pet scan': 3,
    fdg: 2,
    suvmax: 2,
  }) >= 3;
}

function evidenciaTomografia(texto: string, dicom: boolean) {
  if (dicom) return true;
  if (evidenciaPetCt(texto)) return false;
  const n = normalizarTexto(texto);
  return pontuarTermos(n, [
    'tomografia computadorizada',
    'tomografia de tórax',
    'tomografia toracica',
    'tomografia abdominal',
    'ct scan',
    'computed tomography',
    'laudo radiológico',
    'laudo radiológico',
    'recist 1.1',
  ], {
    'tomografia computadorizada': 4,
    'computed tomography': 4,
    'ct scan': 3,
  }) >= 3;
}

function contagemSinaisFortes(texto: string, dicom: boolean) {
  let total = 0;
  if (unidadesMedicas.test(texto)) total += 1;
  if (estruturaRelatorio.test(texto)) total += 1;
  if (pontuarTermos(normalizarTexto(texto), [
    'hemograma', 'hemoglobina', 'leucocitos', 'plaquetas', 'ldh', 'lactato desidrogenase',
    'valor de referência', 'crm', 'laboratorio', 'laboratório',
  ]) >= 2) total += 1;
  if (evidenciaPetCt(texto) || evidenciaTomografia(texto, dicom)) total += 1;
  return total;
}

function arquivoMedicoValido(texto: string, dicom: boolean, fonte: FonteTexto) {
  if (dicom) return true;
  if (!textoClinicoSuficiente(texto)) return false;
  const fortes = contagemSinaisFortes(texto, dicom);
  if (fonte === 'ocr' || fonte === 'misto') return fortes >= 1;
  return fortes >= 1;
}

function sinaisDeArquivoMedico(file: File, texto: string, dicom: boolean, fonte: FonteTexto) {
  const sinais: string[] = [];
  const extensao = extensaoArquivo(file);

  if (!arquivoMedicoValido(texto, dicom, fonte)) return [];

  if (dicom) sinais.push('metadados DICOM');
  if (unidadesMedicas.test(texto)) sinais.push('valores laboratoriais com unidades médicas');
  if (termosClinicos.test(texto)) sinais.push('termos clínicos reconhecidos');
  if (estruturaRelatorio.test(texto)) sinais.push('estrutura de relatório médico');
  if ((file.type.includes('dicom') || ['dcm', 'dicom'].includes(extensao)) && dicom) sinais.push('formato DICOM válido');
  if (evidenciaPetCt(texto)) sinais.push('evidência de PET-CT no texto');
  if (evidenciaTomografia(texto, dicom)) sinais.push('evidência de tomografia no texto');

  return sinais;
}

type CandidatoClassificacao = ClassificacaoExame & { score: number };

function classificarExame(texto: string, dicom: boolean): ClassificacaoExame {
  const normalizado = normalizarTexto(texto);

  if (evidenciaPetCt(texto)) {
    return { categoria: 'Imagem', tipoExame: 'PET-CT' };
  }
  if (evidenciaTomografia(texto, dicom)) {
    return { categoria: 'Imagem', tipoExame: 'Tomografia (TC)' };
  }

  const candidatos: CandidatoClassificacao[] = [
    {
      categoria: 'Imagem',
      tipoExame: 'PET-CT',
      score: 0,
    },
    {
      categoria: 'Imagem',
      tipoExame: 'Tomografia (TC)',
      score: 0,
    },
    {
      categoria: 'Moleculares',
      tipoExame: 'PD-L1',
      score: pontuarTermos(normalizado, ['pd-l1', 'pd l1', 'pdl1', 'programmed death'], { 'pd-l1': 3, pdl1: 3 }),
    },
    {
      categoria: 'Moleculares',
      tipoExame: 'ctDNA',
      score: pontuarTermos(normalizado, ['ctdna', 'ct dna', 'biopsia liquida', 'biópsia líquida', 'circulating tumor'], { ctdna: 3 }),
    },
    {
      categoria: 'Moleculares',
      tipoExame: 'TMB',
      score: pontuarTermos(normalizado, ['tmb', 'carga mutacional', 'tumor mutational burden'], { tmb: 3 }),
    },
    {
      categoria: 'Moleculares',
      tipoExame: 'Farmacogenômica',
      score: pontuarTermos(normalizado, ['farmacogenomica', 'farmacogenômica', 'pharmacogenomic']),
    },
    {
      categoria: 'Moleculares',
      tipoExame: 'Painel molecular',
      score: pontuarTermos(normalizado, ['painel molecular', 'sequenciamento', 'ngs', 'next generation']),
    },
    {
      categoria: 'Laboratoriais',
      tipoExame: 'Hemograma completo',
      score: pontuarTermos(normalizado, ['hemograma', 'hemoglobina', 'hematocrito', 'eritrocitos', 'cbc', 'complete blood count'], {
        hemograma: 4,
        hemoglobina: 2,
        hematocrito: 2,
        cbc: 2,
      }) + pontuarTermos(normalizado, ['leucocitos', 'plaquetas', 'neutrofilos', 'linfocitos']),
    },
    {
      categoria: 'Laboratoriais',
      tipoExame: 'Painel laboratorial',
      score: pontuarTermos(normalizado, ['lactato desidrogenase', 'bilirrubina', 'creatinina', 'ureia', 'bioquimica', 'bioquímica'], {
        'lactato desidrogenase': 2,
        bilirrubina: 2,
      }) + pontuarTermos(normalizado, ['ldh', 'tgo', 'tgp', 'ast', 'alt', 'amilase', 'lipase']) + (unidadesMedicas.test(texto) ? 1 : 0),
    },
  ];

  const ordenados = candidatos.sort((a, b) => b.score - a.score);
  const melhor = ordenados[0];

  if (melhor && melhor.score >= 2) {
    return { categoria: melhor.categoria, tipoExame: melhor.tipoExame };
  }

  if (melhor && melhor.score === 1 && melhor.categoria !== 'Imagem') {
    if (unidadesMedicas.test(texto) || estruturaRelatorio.test(texto)) {
      return { categoria: melhor.categoria, tipoExame: melhor.tipoExame };
    }
  }

  if (unidadesMedicas.test(texto) && estruturaRelatorio.test(texto)) {
    return { categoria: 'Laboratoriais', tipoExame: 'Painel laboratorial' };
  }

  if (unidadesMedicas.test(texto)) {
    return { categoria: 'Laboratoriais', tipoExame: 'Painel laboratorial' };
  }

  return { categoria: 'Laboratoriais', tipoExame: 'Não identificado' };
}

function numeroDeTexto(valor: string) {
  const numero = Number(valor.replace(/[<>]/g, '').replace(',', '.').trim());
  return Number.isFinite(numero) ? numero : null;
}

function statusBiomarcador(valor: number | null, definicao: DefinicaoBiomarcador) {
  if (valor === null) return { status: 'IDENTIFICADO' as const, critico: false };
  if (definicao.referenciaMin !== undefined && valor < definicao.referenciaMin) return { status: 'ABAIXO' as const, critico: definicao.criticidade !== 'estavel' };
  if (definicao.referenciaMax !== undefined && valor > definicao.referenciaMax) return { status: 'ACIMA' as const, critico: definicao.criticidade !== 'estavel' };
  return { status: 'NORMAL' as const, critico: false };
}

function valorProximoAoAlias(texto: string, aliases: string[]) {
  const def = definicoesBiomarcadores.find((d) => d.aliases.some((a) => aliases.includes(a)));
  const extraido = extrairValorProximoAlias(texto, aliases, {
    unidadePadrao: def?.unidade,
    escalaMil: ['Leucócitos', 'Neutrófilos', 'Linfócitos', 'Plaquetas'].includes(def?.nome || ''),
  });
  if (!extraido) return null;
  return { valor: extraido.valor, unidade: extraido.unidade, referencia: extraido.referencia };
}

function extrairBiomarcadoresEstruturados(texto: string) {
  const parseados = extrairBiomarcadoresLaudo(texto);
  if (!parseados.length) return null;

  return parseados.map((item) => {
    const definicao = definicoesBiomarcadores.find((d) => d.nome === item.nome);
    const numero = item.valorNumerico;
    const statusParser = item.status as BiomarcadorClinico['status'] | undefined;
    const status = statusParser && statusParser !== 'IDENTIFICADO'
      ? { status: statusParser, critico: statusParser !== 'NORMAL' && (definicao?.criticidade !== 'estavel') }
      : definicao
        ? statusBiomarcador(numero, definicao)
        : { status: 'IDENTIFICADO' as const, critico: false };
    return {
      nome: item.nome,
      valor: item.valor,
      unidade: item.unidade || definicao?.unidade || '',
      referencia: item.referencia || definicao?.referencia || 'Conforme laudo',
      criticidade: definicao?.criticidade || 'atencao',
      referencia_min: definicao?.referenciaMin,
      referencia_max: definicao?.referenciaMax,
      status: status.status,
      critico: status.critico,
    } satisfies BiomarcadorClinico;
  });
}

function categoriaAgente(categoria?: string | null): CategoriaClinica | null {
  if (!categoria) return null;
  const normalizada = normalizarTexto(categoria);
  if (normalizada.includes('imagem')) return 'Imagem';
  if (normalizada.includes('molecular')) return 'Moleculares';
  if (normalizada.includes('laborator')) return 'Laboratoriais';
  return null;
}

function classificacaoDoAgente(classificacao?: ClassificacaoExameMedicoApi | null): ClassificacaoExame | null {
  if (!classificacao?.ehExameMedico || !classificacao.tipoExame) return null;
  const categoria = categoriaAgente(classificacao.categoria);
  if (!categoria) return null;
  const candidato = { tipoExame: classificacao.tipoExame, categoria };
  if (!classificacaoSuportada(candidato) && !classificacao.biomarcadores?.length) return null;
  return candidato;
}

function biomarcadoresDoAgente(classificacao?: ClassificacaoExameMedicoApi | null): BiomarcadorClinico[] {
  if (!classificacao?.ehExameMedico || !Array.isArray(classificacao.biomarcadores)) return [];

  const biomarcadores: BiomarcadorClinico[] = [];
  for (const item of classificacao.biomarcadores) {
    const nome = String(item.nome || '').trim();
    const valor = String(item.valor || '').trim();
    if (!nome || !valor) continue;
    const status = item.status || 'IDENTIFICADO';
    biomarcadores.push({
      nome,
      valor,
      unidade: item.unidade || '',
      referencia: item.referencia || 'Conforme laudo',
      criticidade: (item.criticidade as CriticidadeClinica) || (status === 'NORMAL' ? 'estavel' : 'atencao'),
      referencia_min: item.referencia_min,
      referencia_max: item.referencia_max,
      status,
      critico: item.critico ?? (status === 'ABAIXO' || status === 'ACIMA'),
    });
  }
  return biomarcadores;
}

function extrairBiomarcadores(texto: string, classificacao: ClassificacaoExame, dicom: boolean): BiomarcadorClinico[] {
  if (classificacao.categoria === 'Imagem') {
    const pet = classificacao.tipoExame === 'PET-CT' && evidenciaPetCt(texto);
    const tc = classificacao.tipoExame === 'Tomografia (TC)' && evidenciaTomografia(texto, dicom);
    if (!pet && !tc) return [];
    return [{
      nome: classificacao.tipoExame,
      valor: 'Laudo identificado',
      unidade: '',
      referencia: pet ? 'Revisão nuclear medicina / radiologia' : 'Revisão radiológica',
      criticidade: 'critico',
      status: 'IDENTIFICADO',
      critico: false,
    }];
  }

  const normalizado = normalizarTexto(texto);
  const estruturados = extrairBiomarcadoresEstruturados(texto);
  if (estruturados?.length) return estruturados;

  const biomarcadores = definicoesBiomarcadores.flatMap((definicao) => {
    const detectado = definicao.aliases.some((alias) => contemTermoClinico(normalizado, alias));
    if (!detectado) return [];

    const extraido = valorProximoAoAlias(texto, definicao.aliases);
    const valor = extraido?.valor || 'Detectado';
    const numero = extraido ? numeroDeTexto(extraido.valor) : null;
    const status = statusBiomarcador(numero, definicao);

    return [{
      nome: definicao.nome,
      valor,
      unidade: extraido?.unidade || definicao.unidade || '',
      referencia: extraido?.referencia || definicao.referencia || 'Conforme laudo',
      criticidade: definicao.criticidade,
      referencia_min: definicao.referenciaMin,
      referencia_max: definicao.referenciaMax,
      status: status.status,
      critico: status.critico,
    }];
  });

  if (biomarcadores.length) return biomarcadores;

  return [];
}

function extrairDataRotulada(texto: string) {
  const datas = [
    /(?:data\s*(?:do|da)?\s*)?(?:coleta|colheita|exame|resultado|laudo|solicita(?:ç|c)[aã]o)\s*[:-]?\s*(\d{1,2}\/\d{1,2}\/\d{2,4}|\d{4}-\d{2}-\d{2})/i,
    /(?:coletado|realizado|emitido|liberado)\s*(?:em|no dia)?\s*[:-]?\s*(\d{1,2}\/\d{1,2}\/\d{2,4}|\d{4}-\d{2}-\d{2})/i,
  ];

  for (const regex of datas) {
    const match = texto.match(regex)?.[1];
    if (match) return match;
  }

  return null;
}

function extrairData(texto: string) {
  const meta = extrairMetadadosLaudo(texto);
  return meta.dataColeta || meta.dataResultado || extrairDataRotulada(texto);
}

function extrairLaboratorio(texto: string) {
  const meta = extrairMetadadosLaudo(texto);
  return meta.laboratorio || texto.match(/(?:laborat[óo]rio|hospital|cl[ií]nica)\s*[:-]?\s*([A-ZÀ-ÿ0-9 .&-]{3,80})/i)?.[1]?.trim() || null;
}

function gerarAchadosCriticos(biomarcadores: BiomarcadorClinico[], classificacao: ClassificacaoExame): AchadoClinico[] {
  const achados = biomarcadores
    .filter((item) => item.critico || item.status === 'ABAIXO' || item.status === 'ACIMA')
    .map((item) => ({
      descricao: `${item.nome} ${item.status === 'ABAIXO' ? 'abaixo' : item.status === 'ACIMA' ? 'acima' : 'alterado'} do intervalo de referência (${item.valor}${item.unidade ? ` ${item.unidade}` : ''}).`,
      criticidade: item.criticidade,
      origem: classificacao.tipoExame,
    }));

  if (achados.length) return achados;

  return [{
    descricao: `${classificacao.tipoExame} identificado e estruturado sem achado crítico automático.`,
    criticidade: 'estavel',
    origem: classificacao.tipoExame,
  }];
}

function categoriaJson(categoria: CategoriaClinica) {
  if (categoria === 'Laboratoriais') return 'Laboratorial';
  if (categoria === 'Moleculares') return 'Molecular';
  return 'Imagem';
}

function documentTypePorCategoria(categoria: CategoriaClinica): TipoDocumentoClinico {
  if (categoria === 'Imagem') return 'imagem';
  if (categoria === 'Laboratoriais') return 'laboratorio';
  return 'laudo';
}

function itemDeBiomarcador(bio: BiomarcadorClinico): ItemSecaoDigitalizada {
  return {
    nome: bio.nome,
    valor: bio.valor,
    unidade: bio.unidade,
    referencia: bio.referencia,
    status: bio.status,
    critico: bio.critico,
  };
}

function digitalizarSecoesExame(
  texto: string,
  biomarcadores: BiomarcadorClinico[],
  _classificacao: ClassificacaoExame,
  dicom: boolean,
): SecaoDigitalizada[] {
  const normalizado = normalizarTexto(texto);

  const secaoPorCodigo = (codigo: string, nome: string, categoria: string, itens: ItemSecaoDigitalizada[]): SecaoDigitalizada => ({
    codigo,
    nome,
    categoria,
    detectado: itens.length > 0,
    itens,
  });

  const bio = (nomes: string[]) => biomarcadores.filter((item) => nomes.includes(item.nome));
  const termo = (aliases: string[]) => aliases.some((alias) => contemTermoClinico(normalizado, alias));

  const secoes: SecaoDigitalizada[] = [];

  const itensHemograma = bio(['Hemoglobina', 'Leucócitos', 'Neutrófilos', 'Neutrófilos (abs.)', 'Linfócitos', 'Linfócitos (abs.)', 'Plaquetas']).map(itemDeBiomarcador);
  if (itensHemograma.length >= 2 || termo(['hemograma', 'cbc', 'complete blood count'])) {
    secoes.push(secaoPorCodigo('hemograma_completo', 'Hemograma completo', 'Laboratorial', itensHemograma));
  }

  const itensLinf = bio(['Linfócitos', 'Linfócitos (abs.)']).map(itemDeBiomarcador);
  if (itensLinf.length && !secoes.some((s) => s.codigo === 'hemograma_completo')) {
    secoes.push(secaoPorCodigo('linfocitos', 'Linfócitos (contagem isolada)', 'Laboratorial', itensLinf));
  } else if (itensLinf.length && termo(['linfocitos isolad', 'contagem de linfocitos'])) {
    secoes.push(secaoPorCodigo('linfocitos', 'Linfócitos (contagem isolada)', 'Laboratorial', itensLinf));
  }

  const mapaLabMol: Array<{ codigo: string; nome: string; categoria: string; biomarcadores: string[]; aliases: string[] }> = [
    { codigo: 'ldh', nome: 'LDH (Lactato Desidrogenase)', categoria: 'Laboratorial', biomarcadores: ['LDH'], aliases: ['ldh', 'lactato desidrogenase'] },
    { codigo: 'ctdna', nome: 'ctDNA (Biópsia Líquida)', categoria: 'Molecular', biomarcadores: ['ctDNA'], aliases: ['ctdna', 'biopsia liquida'] },
    { codigo: 'pd_l1', nome: 'PD-L1', categoria: 'Molecular', biomarcadores: ['PD-L1'], aliases: ['pd-l1', 'pdl1'] },
    { codigo: 'tmb', nome: 'TMB (Carga Mutacional Tumoral)', categoria: 'Molecular', biomarcadores: ['TMB'], aliases: ['tmb', 'carga mutacional'] },
    { codigo: 'tgo', nome: 'TGO (Transaminase Oxalacética)', categoria: 'Laboratorial', biomarcadores: ['TGO (AST)'], aliases: ['tgo', 'ast'] },
    { codigo: 'tgp', nome: 'TGP (Transaminase Pirúvica)', categoria: 'Laboratorial', biomarcadores: ['TGP (ALT)'], aliases: ['tgp', 'alt'] },
    { codigo: 'bilirrubinas', nome: 'Bilirrubinas', categoria: 'Laboratorial', biomarcadores: ['Bilirrubinas'], aliases: ['bilirrubina', 'bilirrubinas'] },
    { codigo: 'amilase', nome: 'Amilase', categoria: 'Laboratorial', biomarcadores: ['Amilase'], aliases: ['amilase'] },
    { codigo: 'lipase', nome: 'Lipase', categoria: 'Laboratorial', biomarcadores: ['Lipase'], aliases: ['lipase'] },
    { codigo: 'farmacogenomica', nome: 'Farmacogenômica', categoria: 'Molecular', biomarcadores: ['Farmacogenômica'], aliases: ['farmacogenomica', 'farmacogenômica'] },
  ];

  mapaLabMol.forEach((def) => {
    const itens = bio(def.biomarcadores).map(itemDeBiomarcador);
    if (!itens.length) return;
    const comValor = itens.filter((item) => item.valor !== 'Detectado' || unidadesMedicas.test(`${item.valor} ${item.unidade}`));
    if (comValor.length) secoes.push(secaoPorCodigo(def.codigo, def.nome, def.categoria, comValor));
  });

  if (evidenciaPetCt(texto)) {
    secoes.push(secaoPorCodigo('pet_ct', 'PET-CT', 'Imagem', [{
      nome: 'PET-CT',
      valor: 'Laudo identificado',
      unidade: '',
      referencia: 'Revisão nuclear medicina / radiologia',
      status: 'IDENTIFICADO',
    }]));
  } else if (evidenciaTomografia(texto, dicom)) {
    secoes.push(secaoPorCodigo('tomografia', 'Tomografia (TC)', 'Imagem', [{
      nome: 'Tomografia (TC)',
      valor: 'Laudo identificado',
      unidade: '',
      referencia: 'Revisão radiológica',
      status: 'IDENTIFICADO',
    }]));
  }

  return secoes;
}

function biomarcadoresParaPersistencia(secoes: SecaoDigitalizada[], fallback: BiomarcadorClinico[]): BiomarcadorClinico[] {
  const extraidos: BiomarcadorClinico[] = secoes.flatMap((secao) =>
    secao.itens.map((item) => ({
      nome: item.nome,
      valor: item.valor,
      unidade: item.unidade,
      referencia: item.referencia || '',
      status: item.status as BiomarcadorClinico['status'],
      critico: item.critico,
      criticidade: (item.critico ? 'critico' : 'atencao') as CriticidadeClinica,
      exame_codigo: secao.codigo,
      exame_nome: secao.nome,
      secao_categoria: secao.categoria,
    })),
  );

  if (extraidos.length) return extraidos;

  return fallback.map((item) => ({
    ...item,
    exame_codigo: item.exame_codigo || 'geral',
    exame_nome: item.exame_nome || 'Dados clínicos',
    secao_categoria: item.secao_categoria || 'Laboratorial',
  }));
}

function gerarResumo(classificacao: ClassificacaoExame, biomarcadores: BiomarcadorClinico[], achados: AchadoClinico[]) {
  const criticos = achados.filter((achado) => achado.criticidade !== 'estavel');
  if (classificacao.categoria === 'Imagem') {
    return `${classificacao.tipoExame} identificado por conteúdo clínico e indexado para revisão médica estruturada.`;
  }
  if (criticos.length) {
    return `${classificacao.tipoExame} identificado com ${biomarcadores.length} biomarcador(es) estruturado(s) e ${criticos.length} achado(s) prioritário(s).`;
  }
  return `${classificacao.tipoExame} identificado com ${biomarcadores.length} dado(s) clínico(s) estruturado(s), sem achado crítico automático.`;
}

function textoCurto(valor: string, limite = 900) {
  const limpo = limparTextoExtraido(valor);
  if (limpo.length <= limite) return limpo;
  return `${limpo.slice(0, limite).trim()}...`;
}

function trechoPorCabecalho(texto: string, atual: RegExp, todos: RegExp[]) {
  const match = atual.exec(texto);
  if (!match) return '';
  const inicio = (match.index ?? 0) + match[0].length;
  const restante = texto.slice(inicio);
  const proximos = todos
    .filter((regex) => regex !== atual)
    .map((regex) => {
      regex.lastIndex = 0;
      const proximo = regex.exec(restante);
      return proximo?.index ?? -1;
    })
    .filter((indice) => indice >= 0);
  const fim = proximos.length ? Math.min(...proximos) : restante.length;
  atual.lastIndex = 0;
  return textoCurto(restante.slice(0, fim));
}

function gerarLaudoEstruturado(
  texto: string,
  classificacao: ClassificacaoExame,
  biomarcadores: BiomarcadorClinico[],
  achados: AchadoClinico[],
  metadados: ReturnType<typeof extrairMetadadosLaudo>,
  risco: RiscoClinicoDocumento,
): SecaoLaudoEstruturado[] {
  const secoes: SecaoLaudoEstruturado[] = [];
  const identificacao = [
    { rotulo: 'Tipo de exame', valor: classificacao.tipoExame },
    { rotulo: 'Categoria', valor: classificacao.categoria },
    { rotulo: 'Paciente no laudo', valor: metadados.paciente || '' },
    { rotulo: 'Laboratório/serviço', valor: metadados.laboratorio || '' },
    { rotulo: 'Data da coleta', valor: metadados.dataColeta || '' },
    { rotulo: 'Data do resultado', valor: metadados.dataResultado || '' },
    { rotulo: 'Responsável', valor: metadados.medico || '' },
    { rotulo: 'CRM', valor: metadados.crm || '' },
  ].filter((item) => item.valor);

  if (identificacao.length) {
    secoes.push({ codigo: 'identificacao', titulo: 'Identificação do laudo', itens: identificacao });
  }

  const textoNormalizado = texto.replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ');
  const cabecalhos = [
    { codigo: 'indicacao', titulo: 'Indicação clínica', regex: /\b(?:indica[cç][aã]o(?: cl[ií]nica)?|hist[oó]ria cl[ií]nica|dados cl[ií]nicos|hip[oó]tese diagn[oó]stica)\s*[:\-–]?\s*/i },
    { codigo: 'material_metodo', titulo: 'Material e método', regex: /\b(?:material|m[eé]todo|metodologia|t[eé]cnica|protocolo)\s*[:\-–]?\s*/i },
    { codigo: 'achados', titulo: 'Achados descritos', regex: /\b(?:achados|resultado(?:s)?|descri[cç][aã]o|an[aá]lise)\s*[:\-–]?\s*/i },
    { codigo: 'impressao', titulo: 'Impressão diagnóstica / conclusão', regex: /\b(?:impress[aã]o(?: diagn[oó]stica)?|conclus[aã]o|parecer|diagn[oó]stico)\s*[:\-–]?\s*/i },
  ];
  const regexes = cabecalhos.map((item) => item.regex);

  for (const secao of cabecalhos) {
    const trecho = trechoPorCabecalho(textoNormalizado, secao.regex, regexes);
    if (trecho) secoes.push({ codigo: secao.codigo, titulo: secao.titulo, texto: [trecho] });
  }

  if (!secoes.some((secao) => secao.codigo === 'achados')) {
    const linhas = textoNormalizado
      .split(/\n|(?<=\.)\s+(?=[A-ZÁÉÍÓÚ])/)
      .map((linha) => textoCurto(linha, 280))
      .filter((linha) => linha.length >= 24)
      .slice(0, 6);
    if (linhas.length) secoes.push({ codigo: 'achados', titulo: 'Achados descritos', texto: linhas });
  }

  const itensRisco = [
    { rotulo: 'Nível', valor: risco.rotulo, status: risco.statusPaciente },
    { rotulo: 'Recomendação', valor: risco.recomendacao, status: risco.statusPaciente },
    ...risco.justificativas.map((justificativa) => ({ rotulo: 'Justificativa', valor: justificativa, status: risco.statusPaciente })),
  ];
  secoes.push({ codigo: 'risco_clinico', titulo: 'Leitura do Gêmeo Digital', itens: itensRisco });

  if (biomarcadores.length) {
    secoes.push({
      codigo: 'dados_extraidos',
      titulo: 'Dados extraídos',
      itens: biomarcadores.map((item) => ({
        rotulo: item.nome,
        valor: `${item.valor}${item.unidade ? ` ${item.unidade}` : ''} (${item.referencia})`,
        status: item.status || item.criticidade,
      })),
    });
  }

  if (achados.length) {
    secoes.push({
      codigo: 'achados_prioritarios',
      titulo: 'Achados prioritários',
      itens: achados.map((achado) => ({
        rotulo: achado.criticidade === 'critico' ? 'Crítico' : achado.criticidade === 'atencao' ? 'Atenção' : 'Estável',
        valor: achado.descricao,
        status: achado.criticidade,
      })),
    });
  }

  return secoes;
}

function numeroBiomarcador(item: BiomarcadorClinico | undefined) {
  if (!item) return null;
  return numeroDeTexto(item.valor);
}

function biomarcadorPorNome(biomarcadores: BiomarcadorClinico[], nomes: string[]) {
  const alvos = nomes.map(normalizarTexto);
  return biomarcadores.find((item) => {
    const nome = normalizarTexto(item.nome);
    return alvos.some((alvo) => nome.includes(alvo) || alvo.includes(nome));
  });
}

function calcularRiscoClinicoDocumento(
  classificacao: ClassificacaoExame,
  biomarcadores: BiomarcadorClinico[],
  achados: AchadoClinico[],
  texto: string,
): RiscoClinicoDocumento {
  let nivel: 0 | 1 | 2 | 3 = 0;
  const justificativas: string[] = [];
  const alterados = biomarcadores.filter((item) => item.status === 'ACIMA' || item.status === 'ABAIXO' || item.critico);
  const criticos = alterados.filter((item) => item.critico || item.criticidade === 'critico');

  if (alterados.length === 1) {
    nivel = 1;
    justificativas.push(`Alteração isolada em ${alterados[0].nome}.`);
  }
  if (alterados.length >= 2) {
    nivel = 2;
    justificativas.push(`${alterados.length} variáveis alteradas em confluência.`);
  }
  if (criticos.length >= 1) {
    nivel = Math.max(nivel, criticos.length >= 2 ? 3 : 2) as RiscoClinicoDocumento['nivel'];
    justificativas.push(`${criticos.length} achado(s) crítico(s) em biomarcadores prioritários.`);
  }

  const neutrofilosAbs = biomarcadorPorNome(biomarcadores, ['neutrófilos (abs.)', 'neutrofilos (abs.)', 'neutrófilos', 'neutrofilos']);
  const linfocitosAbs = biomarcadorPorNome(biomarcadores, ['linfócitos (abs.)', 'linfocitos (abs.)', 'linfócitos', 'linfocitos']);
  const neutro = numeroBiomarcador(neutrofilosAbs);
  const linf = numeroBiomarcador(linfocitosAbs);
  if (neutro && linf && linf > 0) {
    const nlr = neutro / linf;
    if (nlr >= 5) {
      nivel = 3;
      justificativas.push(`NLR ${nlr.toFixed(2)} acima do limiar crítico (> 5,0).`);
    } else if (nlr >= 3) {
      nivel = Math.max(nivel, 1) as RiscoClinicoDocumento['nivel'];
      justificativas.push(`NLR ${nlr.toFixed(2)} em faixa de monitoramento (> 3,0).`);
    }
  }

  const textoN = normalizarTexto(texto);
  if (classificacao.categoria === 'Imagem' && /\b(progressao|progressão|nova lesao|nova lesão|aumento|metastase|metástase)\b/i.test(textoN)) {
    nivel = Math.max(nivel, 2) as RiscoClinicoDocumento['nivel'];
    justificativas.push('Laudo de imagem sugere progressão ou nova lesão.');
  }
  if (/\b(falencia|falência|colapso|urgencia|urgência|emergencia|emergência)\b/i.test(textoN)) {
    nivel = 3;
    justificativas.push('Texto do laudo contém sinal de urgência clínica.');
  }

  const achadosRelevantes = achados.filter((achado) => achado.criticidade !== 'estavel');
  if (!justificativas.length && achadosRelevantes.length) {
    nivel = Math.max(nivel, 1) as RiscoClinicoDocumento['nivel'];
    justificativas.push(`${achadosRelevantes.length} achado(s) relevante(s) para revisão.`);
  }

  const statusPaciente: RiscoClinicoDocumento['statusPaciente'] =
    nivel >= 3 ? 'critico' : nivel === 2 ? 'risco-biologico' : nivel === 1 ? 'monitoramento' : 'estavel';
  const rotulo = nivel === 3 ? 'Nível 3 - emergência crítica'
    : nivel === 2 ? 'Nível 2 - risco biológico'
      : nivel === 1 ? 'Nível 1 - alteração isolada'
        : 'Estável';
  const recomendacao = nivel === 3 ? 'Revisar conduta e risco de falência em até 72h.'
    : nivel === 2 ? 'Priorizar revisão clínica por confluência de sinais.'
      : nivel === 1 ? 'Monitorar tendência e comparar com o próximo exame.'
        : 'Manter acompanhamento de rotina.';
  const resumo = justificativas.length ? justificativas.join(' ') : 'Nenhum sinal automático de alerta no laudo digitalizado.';

  return { nivel, statusPaciente, rotulo, resumo, justificativas, recomendacao };
}

async function validarComAgente(
  file: File,
  extracao: TextoExtraido,
  sinais: string[],
  biomarcadoresParciais: BiomarcadorClinico[] = [],
) {
  try {
    return await classifyMedicalExam({
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      extensao: extracao.extensao,
      extractedText: extracao.texto,
      dicom: extracao.dicom,
      fonteTexto: extracao.fonte,
      sinaisValidacao: sinais,
      biomarcadores: biomarcadoresParciais,
    });
  } catch (erro) {
    console.warn('[clinical-document] Agente de classificação indisponível', erro);
    return null;
  }
}

export async function processarDocumentoClinico(
  file: File,
  onProgress?: (progresso: ProcessamentoProgresso) => void,
): Promise<ProcessamentoClinicoValido | ProcessamentoClinicoInvalido> {

  if (!arquivoExameSuportado(file)) {
    return {
      valido: false,
      aviso: AVISO_ARQUIVO_INVALIDO,
      motivo: 'Formato de arquivo não suportado. Envie PDF, imagem (JPG/PNG/TIFF), DICOM, DOCX ou CSV de laudo.',
      mimeType: file.type || 'application/octet-stream',
      extensao: extensaoArquivo(file),
      extractedText: '',
    };
  }

  const extracao = await extrairTextoArquivo(file, onProgress);

  onProgress?.({ etapa: 'validacao', mensagem: 'Validando arquivo…' });

  let sinais = sinaisDeArquivoMedico(file, extracao.texto, extracao.dicom, extracao.fonte);
  if (extracao.fonte === 'ocr' || extracao.fonte === 'misto') {
    sinais.push('texto obtido por OCR médico (Tesseract)');
  }

  const classificacaoLocal = classificarExame(extracao.texto, extracao.dicom);
  const biomarcadoresLocais = extrairBiomarcadores(extracao.texto, classificacaoLocal, extracao.dicom);

  onProgress?.({ etapa: 'validacao', mensagem: 'Interpretando conteúdo clínico…' });
  const classificacaoAgente = await validarComAgente(file, extracao, sinais, biomarcadoresLocais);
  if (classificacaoAgente?.ai?.status === 'unavailable') {
    onProgress?.({ etapa: 'validacao', mensagem: 'IA online indisponível. Extração local disponível para revisão médica.' });
  }
  const biomarcadoresAgente = biomarcadoresDoAgente(classificacaoAgente);
  const agenteRejeita = classificacaoAgente && !classificacaoAgente.ehExameMedico && classificacaoAgente.confianca >= 0.55;

  if (agenteRejeita) {
    console.warn('[clinical-document] Arquivo rejeitado na classificação', {
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      extensao: extracao.extensao,
      motivo: classificacaoAgente.motivo,
      agente: classificacaoAgente.agente,
      textoExtraidoChars: extracao.texto.length,
    });

    return {
      valido: false,
      aviso: AVISO_ARQUIVO_INVALIDO,
      motivo: classificacaoAgente.motivo || 'Não foi identificado um exame suportado para digitalização.',
      mimeType: file.type || 'application/octet-stream',
      extensao: extracao.extensao,
      extractedText: extracao.texto,
    };
  }

  if (!sinais.length) {
    const rejeitar = classificacaoAgente
      ? !classificacaoAgente.ehExameMedico && classificacaoAgente.confianca >= 0.55
      : !extracao.dicom && !textoClinicoSuficiente(extracao.texto);

    if (rejeitar) {
      const motivoPdf = classificacaoAgente?.motivo || ((file.type === 'application/pdf' || extracao.extensao === 'pdf') && !textoClinicoSuficiente(extracao.texto)
        ? 'Texto clínico insuficiente após OCR (PDF possivelmente em branco, ilegível ou corrompido).'
        : file.type.startsWith('image/')
          ? 'Imagem sem conteúdo clínico legível após OCR.'
          : 'Nenhum valor laboratorial, termo clínico, metadado DICOM ou estrutura de relatório médico foi identificado.');

      console.warn('[clinical-document] Arquivo rejeitado na validação', {
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        extensao: extracao.extensao,
        motivo: motivoPdf,
        agente: classificacaoAgente?.agente,
        textoExtraidoChars: extracao.texto.length,
      });

      return {
        valido: false,
        aviso: AVISO_ARQUIVO_INVALIDO,
        motivo: motivoPdf,
        mimeType: file.type || 'application/octet-stream',
        extensao: extracao.extensao,
        extractedText: extracao.texto,
      };
    }

    if (classificacaoAgente?.ehExameMedico) {
      sinais = [
        'classificação pelo serviço de análise',
        ...(classificacaoAgente.criteriosAtendidos || []),
      ];
    } else if (extracao.dicom || textoClinicoSuficiente(extracao.texto)) {
      sinais = ['conteúdo clínico em formato de exame'];
    }
  }

  onProgress?.({ etapa: 'classificacao', mensagem: 'Identificando tipo de exame…' });

  const classificacao = classificacaoDoAgente(classificacaoAgente) || classificacaoLocal;
  let biomarcadores = biomarcadoresAgente.length ? biomarcadoresAgente : biomarcadoresLocais;
  let secoesDigitalizadas = digitalizarSecoesExame(extracao.texto, biomarcadores, classificacao, extracao.dicom);

  if (!biomarcadores.length && !secoesDigitalizadas.length) {
    const agenteAceita =
      classificacaoAgente?.ehExameMedico &&
      classificacaoAgente.confianca >= 0.35 &&
      classificacaoSuportada(classificacao);

    if (!agenteAceita && !extracao.dicom) {
      console.warn('[clinical-document] Arquivo rejeitado: sem dados estruturados confiáveis', {
        fileName: file.name,
        tipoExame: classificacao.tipoExame,
        agente: classificacaoAgente?.agente,
      });
      return {
        valido: false,
        aviso: AVISO_ARQUIVO_INVALIDO,
        motivo: classificacaoAgente?.motivo || 'Não foi possível extrair dados clínicos estruturados com confiança a partir deste arquivo.',
        mimeType: file.type || 'application/octet-stream',
        extensao: extracao.extensao,
        extractedText: extracao.texto,
      };
    }

    if (agenteAceita) {
      sinais.push('confirmado pelo serviço de análise');
      biomarcadores = [{
        nome: classificacao.tipoExame,
        valor: 'Laudo identificado (serviço de análise)',
        unidade: '',
        referencia: 'Revisão médica',
        criticidade: classificacao.categoria === 'Moleculares' ? 'critico' : 'atencao',
        status: 'IDENTIFICADO',
        critico: false,
      }];
      secoesDigitalizadas = [{
        codigo: 'geral',
        nome: classificacao.tipoExame,
        categoria: classificacao.categoria === 'Imagem' ? 'Imagem' : 'Laboratorial',
        detectado: true,
        itens: biomarcadores.map((item) => ({
          nome: item.nome,
          valor: item.valor,
          unidade: item.unidade,
          referencia: item.referencia,
          status: item.status,
          critico: item.critico,
        })),
      }];
    }
  }
  const biomarcadoresPersistencia = biomarcadoresParaPersistencia(secoesDigitalizadas, biomarcadores);
  if (classificacaoAgente?.ai?.status === 'unavailable') {
    sinais.push(`IA online indisponível: ${classificacaoAgente.ai.message || 'Revise a extração local.'}`);
  }
  const criticalFindings = gerarAchadosCriticos(biomarcadores, classificacao);
  const riscoClinico = calcularRiscoClinicoDocumento(classificacao, biomarcadores, criticalFindings, extracao.texto);
  const clinicalSummary = gerarResumo(classificacao, biomarcadores, criticalFindings);
  const resumoSecoes = resumoClinicoLimpo(clinicalSummary, classificacao.tipoExame) || clinicalSummary;
  const dataColeta = extrairData(extracao.texto);
  const laboratorio = extrairLaboratorio(extracao.texto);
  const metadadosLaudo = extrairMetadadosLaudo(extracao.texto);
  const textoNormalizado = normalizarTextoLaudo(extracao.texto);
  const laudoEstruturado = gerarLaudoEstruturado(
    extracao.texto,
    classificacao,
    biomarcadoresPersistencia,
    criticalFindings,
    metadadosLaudo,
    riscoClinico,
  );

  console.info('[clinical-document] Exame classificado', {
    fileName: file.name,
    tipoExame: classificacao.tipoExame,
    categoria: classificacao.categoria,
    secoesDigitalizadas: secoesDigitalizadas.map((s) => s.codigo),
    fonteTexto: extracao.fonte,
    paginasOcr: extracao.paginasOcr,
    sinais,
    textoExtraidoChars: extracao.texto.length,
  });

  return {
    valido: true,
    tipoExame: classificacao.tipoExame,
    categoria: classificacao.categoria,
    documentType: documentTypePorCategoria(classificacao.categoria),
    extractedText: textoNormalizado,
    structuredData: {
      tipo_exame: classificacao.tipoExame,
      tipoExame: classificacao.tipoExame,
      categoria: categoriaJson(classificacao.categoria),
      data_coleta: dataColeta,
      data_resultado: metadadosLaudo.dataResultado || dataColeta,
      laboratorio,
      medico_responsavel: metadadosLaudo.medico || null,
      crm: metadadosLaudo.crm || null,
      convenio: metadadosLaudo.convenio || null,
      paciente_laudo: metadadosLaudo.paciente || null,
      metadados_laudo: metadadosLaudo,
      biomarcadores,
      secoes_digitalizadas: secoesDigitalizadas,
      laudo_estruturado: laudoEstruturado,
      risco_clinico: riscoClinico,
      catalogo_exames: CATALOGO_EXAMES.map((e) => ({ codigo: e.codigo, nome: e.nome, categoria: e.categoria })),
      resumo_ia: resumoSecoes,
      achados_criticos: criticalFindings.map((achado) => achado.descricao),
      sinais_validacao: sinais,
      classificacao_agente: Boolean(classificacaoAgente),
      ai_processing: classificacaoAgente?.ai || null,
      fonte_texto: extracao.fonte,
      paginas_ocr: extracao.paginasOcr ?? null,
      pipeline: [
        'validacao_medica',
        extracao.fonte === 'ocr' || extracao.fonte === 'misto' ? 'ocr_tesseract' : 'texto_nativo',
        'identificacao_tipo',
        'extracao_estruturada',
        'secoes_por_exame',
        'indexacao',
      ],
    },
    biomarcadores: biomarcadoresPersistencia,
    secoesDigitalizadas,
    criticalFindings,
    clinicalSummary: resumoSecoes,
    ocrVersion: OCR_VERSION,
    sinaisValidacao: sinais,
  };
}
