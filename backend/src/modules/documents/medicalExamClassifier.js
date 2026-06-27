import { logger } from "../../config/logger.js";
import { env } from "../../config/env.js";

const CRITERIA = [
  {
    id: "termos_medicos",
    weight: 2,
    pattern:
      /\b(?:hemograma|laudo|resultado|paciente|oncologia|biopsia|biópsia|tomografia|ressonancia|ressonância|patologia|hematologia|bioquimica|bioquímica|neoplasia|tumor|metastase|metástase|exame|diagnostico|diagnóstico|prognostico|prognóstico|imunohistoquimica|imuno-histoquimica|pet\s*-?\s*ct|dicom|crm|crf)\b/i,
  },
  {
    id: "campos_laudo",
    weight: 2,
    pattern:
      /(?:nome\s+do\s+paciente|paciente\s*:|data\s+(?:do\s+)?(?:exame|coleta|resultado|laudo)|modalidade|instituicao|instituição|m[eé]dico\s+respons[aá]vel|crm\s*[:/]?\s*\d)/i,
  },
  {
    id: "valores_laboratoriais",
    weight: 2,
    pattern:
      /(?:\d+(?:[.,]\d+)?\s*(?:mg\/dL|g\/dL|U\/L|UI\/L|mmol\/L|ng\/mL|pg\/mL|\/mm3|\/mm³|10\^3\/uL|10\^6\/uL|x10\^3\/uL|x10\^6\/uL)\b|\d+(?:[.,]\d+)?\s*%)/i,
  },
  {
    id: "estrutura_relatorio",
    weight: 1,
    pattern:
      /(?:valor\s+de\s+refer[eê]ncia|intervalo\s+de\s+refer[eê]ncia|material|m[eé]todo|laborat[oó]rio|hospital|cl[ií]nica|cnpj|amostra|coleta)/i,
  },
  {
    id: "biomarcadores",
    weight: 2,
    pattern:
      /\b(?:ldh|tgo|tgp|ast|alt|hemoglobina|hematocrito|leuc[oó]citos|plaquetas|linf[oó]citos|neutr[oó]filos|eosin[oó]filos|mon[oó]citos|pd\s*-?\s*l1|ctdna|tmb|suv|pcr|creatinina|bilirrubina)\b/i,
  },
  {
    id: "imagem_oncologica",
    weight: 2,
    pattern:
      /\b(?:pet\s*-?\s*ct|suv\s*max|fdg|recist|tomografia|resson[aâ]ncia|les[aã]o|linfonodo|met[aá]stase|n[oó]dulo|contraste|laudo radiol[oó]gico)\b/i,
  },
];

const NON_MEDICAL_PATTERNS = [
  { id: "contrato", pattern: /\b(?:contrato|loca[cç][aã]o|cl[aá]usula|locador|locat[aá]rio|fiador|assinatura das partes)\b/i },
  { id: "financeiro", pattern: /\b(?:boleto|nota fiscal|fatura|duplicata|pix|chave pix|vencimento|valor total|recibo)\b/i },
  { id: "curriculo", pattern: /\b(?:curr[ií]culo|experi[eê]ncia profissional|compet[eê]ncias|linkedin|objetivo profissional)\b/i },
];

const TIPO_NAO_IDENTIFICADO = "Não identificado";

const SUPPORTED_EXAMS = [
  { code: "hemograma_completo", name: "Hemograma completo", category: "Laboratoriais", aliases: ["hemograma", "hemograma completo", "cbc", "complete blood count"] },
  { code: "ldh", name: "LDH (Lactato Desidrogenase)", category: "Laboratoriais", aliases: ["ldh", "lactato desidrogenase", "desidrogenase lactica"] },
  { code: "ctdna", name: "ctDNA", category: "Moleculares", aliases: ["ctdna", "ct dna", "biopsia liquida", "circulating tumor"] },
  { code: "tomografia", name: "Tomografia (TC)", category: "Imagem", aliases: ["tomografia", "tomografia computadorizada", "tc", "ct scan", "computed tomography"] },
  { code: "pet_ct", name: "PET-CT", category: "Imagem", aliases: ["pet-ct", "pet ct", "petct", "pet/ct", "pet scan", "fdg", "suv"] },
  { code: "pd_l1", name: "PD-L1", category: "Moleculares", aliases: ["pd-l1", "pd l1", "pdl1", "programmed death"] },
  { code: "linfocitos", name: "Linfocitos (contagem isolada)", category: "Laboratoriais", aliases: ["linfocitos", "lymphocytes", "contagem de linfocitos"] },
  { code: "tmb", name: "TMB", category: "Moleculares", aliases: ["tmb", "carga mutacional", "tumor mutational burden"] },
  { code: "tgo", name: "TGO (AST)", category: "Laboratoriais", aliases: ["tgo", "ast", "aspartato aminotransferase", "transaminase oxalacetica"] },
  { code: "tgp", name: "TGP (ALT)", category: "Laboratoriais", aliases: ["tgp", "alt", "alanina aminotransferase", "transaminase piruvica"] },
  { code: "bilirrubinas", name: "Bilirrubinas", category: "Laboratoriais", aliases: ["bilirrubina", "bilirrubinas", "bilirrubina total", "bilirrubina direta", "bilirrubina indireta"] },
  { code: "amilase", name: "Amilase", category: "Laboratoriais", aliases: ["amilase"] },
  { code: "lipase", name: "Lipase", category: "Laboratoriais", aliases: ["lipase"] },
  { code: "farmacogenomica", name: "Farmacogenomica", category: "Moleculares", aliases: ["farmacogenomica", "pharmacogenomic", "pharmacogenomics"] },
];

const BIOMARKER_DEFS = [
  {
    nome: "Hemoglobina",
    aliases: ["hemoglobina", "hb"],
    unidade: "g/dL",
    referencia: "12,0 a 16,0",
    referenciaMin: 12,
    referenciaMax: 16,
    criticidade: "critico",
  },
  {
    nome: "Leucócitos",
    aliases: ["leucocitos", "leucócitos", "wbc"],
    unidade: "/mm3",
    referencia: "4.000 a 10.000",
    referenciaMin: 4000,
    referenciaMax: 10000,
    escalaMil: true,
    criticidade: "atencao",
  },
  {
    nome: "Neutrófilos",
    aliases: ["neutrofilos", "neutrófilos", "neutrophils"],
    unidade: "/mm3",
    referencia: "1.500 a 7.000",
    referenciaMin: 1500,
    referenciaMax: 7000,
    escalaMil: true,
    percentualAbsoluto: true,
    criticidade: "atencao",
  },
  {
    nome: "Linfócitos",
    aliases: ["linfocitos", "linfócitos", "lymphocytes"],
    unidade: "/mm3",
    referencia: "1.000 a 4.800",
    referenciaMin: 1000,
    referenciaMax: 4800,
    escalaMil: true,
    percentualAbsoluto: true,
    criticidade: "critico",
  },
  {
    nome: "Plaquetas",
    aliases: ["plaquetas", "platelets", "contagem de plaquetas"],
    unidade: "/mm3",
    referencia: "150.000 a 450.000",
    referenciaMin: 150000,
    referenciaMax: 450000,
    escalaMil: true,
    criticidade: "atencao",
  },
  {
    nome: "LDH",
    aliases: ["ldh", "lactato desidrogenase", "desidrogenase lactica", "desidrogenase láctica"],
    unidade: "U/L",
    referencia: "< 250",
    referenciaMax: 250,
    criticidade: "critico",
  },
  {
    nome: "TGO (AST)",
    aliases: ["tgo", "ast", "aspartato aminotransferase"],
    unidade: "U/L",
    referencia: "< 40",
    referenciaMax: 40,
    criticidade: "atencao",
  },
  {
    nome: "TGP (ALT)",
    aliases: ["tgp", "alt", "alanina aminotransferase"],
    unidade: "U/L",
    referencia: "< 40",
    referenciaMax: 40,
    criticidade: "atencao",
  },
  {
    nome: "Bilirrubinas",
    aliases: ["bilirrubina", "bilirrubinas", "bilirrubina total"],
    unidade: "mg/dL",
    referencia: "< 1,2",
    referenciaMax: 1.2,
    criticidade: "atencao",
  },
  {
    nome: "PD-L1",
    aliases: ["pdl1", "pd l1", "pd-l1"],
    unidade: "%",
    referencia: "> 50% positivo",
    referenciaMin: 50,
    criticidade: "critico",
  },
  {
    nome: "TMB",
    aliases: ["tmb", "carga mutacional tumoral", "tumor mutational burden"],
    unidade: "mut/Mb",
    referencia: "Conforme laudo molecular",
    criticidade: "atencao",
  },
];

const NUMBER_TOKEN = String.raw`[<>]?\s*(?:\d{1,3}(?:[.\s]\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)`;
const UNIT_TOKEN = String.raw`(?:%|g\s*\/\s*dL|mg\s*\/\s*dL|U\s*\/\s*L|UI\s*\/\s*L|ng\s*\/\s*mL|pg\s*\/\s*mL|\/?\s*mm(?:3|³)|10\^?[36]\s*\/\s*(?:u|µ)?L|x10\^?[36]\s*\/\s*(?:u|µ)?L|mut\s*\/\s*Mb)`;
const MEASURE_RE = new RegExp(`(${NUMBER_TOKEN})\\s*(${UNIT_TOKEN})?`, "gi");
const REFERENCE_RE = new RegExp(`(?:^|[\\s(:;])(${NUMBER_TOKEN})\\s*(?:a|ate|ate|-|–)\\s*(${NUMBER_TOKEN})\\s*(${UNIT_TOKEN})?`, "i");
const REFERENCE_RE_GLOBAL = new RegExp(`(?:^|[\\s(:;])(${NUMBER_TOKEN})\\s*(?:a|ate|ate|-|–)\\s*(${NUMBER_TOKEN})\\s*(${UNIT_TOKEN})?`, "gi");

function normalizarEntrada(payload = {}) {
  return {
    fileName: payload.fileName ?? payload.file_name ?? "",
    mimeType: payload.mimeType ?? payload.mime_type ?? "",
    extensao: String(payload.extensao ?? payload.extension ?? "").toLowerCase(),
    extractedText: payload.extractedText ?? payload.extracted_text ?? "",
    dicom: Boolean(payload.dicom),
    fonteTexto: payload.fonteTexto ?? payload.fonte_texto ?? "",
    sinaisValidacao: payload.sinaisValidacao ?? payload.sinais_validacao ?? [],
    biomarcadores: payload.biomarcadores ?? payload.extracted_biomarkers ?? [],
    structuredData: payload.structuredData ?? payload.structured_data ?? {},
  };
}

function normalizarTexto(valor) {
  return String(valor || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function exameSuportadoPorTipo(tipoExame, categoria) {
  const tipo = normalizarTexto(tipoExame);
  if (!tipo || tipo === normalizarTexto(TIPO_NAO_IDENTIFICADO) || tipo === "laudo medico") return null;

  const categoriaNormalizada = normalizarTexto(categoria);
  return SUPPORTED_EXAMS.find((exame) => {
    if (categoriaNormalizada && normalizarTexto(exame.category) !== categoriaNormalizada) return false;
    const candidatos = [exame.code, exame.name, ...exame.aliases].map(normalizarTexto);
    return candidatos.some((candidato) => candidato === tipo || tipo.includes(candidato) || candidato.includes(tipo));
  }) || null;
}

function analiseTemExameSuportado(analise, payload = {}) {
  if (payload.dicom) return true;
  if (Array.isArray(analise.biomarcadores) && analise.biomarcadores.length > 0) return true;
  return Boolean(exameSuportadoPorTipo(analise.tipoExame, analise.categoria));
}

function escaparRegex(valor) {
  return valor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function prepararTextoClinico(texto) {
  return String(texto || "")
    .replace(/\u0000/g, "\n")
    .replace(/\r\n/g, "\n")
    .replace(/\f/g, "\n")
    .replace(/[|¦]{2,}/g, " ")
    .replace(/(\d)\s+(\d{3})(?=\D|$)/g, "$1.$2")
    .replace(new RegExp(`(\\d)\\s*(${UNIT_TOKEN})`, "gi"), "$1 $2")
    .replace(/(\d)\s*%/g, "$1 %")
    .split("\n")
    .map((linha) =>
      linha
        .replace(/[ \t]+/g, " ")
        .replace(/(?:^|\s)[|Il]{1}(?=\s|$)/g, " ")
        .trim(),
    )
    .filter((linha) => linha && !/^[A-Za-z|Il]{1,2}$/.test(linha))
    .join("\n")
    .trim();
}

function contemAlias(segmento, aliases) {
  const normalizado = normalizarTexto(segmento);
  return aliases.some((alias) => {
    const alvo = normalizarTexto(alias);
    if (!alvo) return false;
    if (alvo.length <= 3) {
      return new RegExp(`(?:^|[^a-z0-9])${escaparRegex(alvo)}(?:[^a-z0-9]|$)`).test(normalizado);
    }
    return normalizado.includes(alvo);
  });
}

function segmentosComAlias(texto, aliases) {
  const linhas = prepararTextoClinico(texto).split("\n");
  const segmentos = [];

  for (let i = 0; i < linhas.length; i += 1) {
    if (!contemAlias(linhas[i], aliases)) continue;
    segmentos.push([linhas[i], linhas[i + 1], linhas[i + 2]].filter(Boolean).join(" "));
  }

  if (!segmentos.length) {
    const normalizado = prepararTextoClinico(texto);
    for (const alias of aliases) {
      const pattern = new RegExp(`.{0,45}${escaparRegex(alias)}.{0,120}`, "i");
      const match = normalizado.match(pattern);
      if (match) segmentos.push(match[0]);
    }
  }

  return [...new Set(segmentos)];
}

function recortarDepoisDoAlias(segmento, aliases) {
  const normalizado = normalizarTexto(segmento);
  let inicio = -1;

  for (const alias of aliases) {
    const idx = normalizado.indexOf(normalizarTexto(alias));
    if (idx >= 0 && (inicio < 0 || idx < inicio)) inicio = idx;
  }

  return inicio >= 0 ? segmento.slice(inicio) : segmento;
}

function parseNumero(valor) {
  const limpo = String(valor || "")
    .replace(/[<>]/g, "")
    .replace(/[^\d,.\s-]/g, "")
    .trim()
    .replace(/\s+(?=\d{3}(?:\D|$))/g, ".");

  if (!limpo) return null;
  if (/^-?\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(limpo)) {
    return Number(limpo.replace(/\./g, "").replace(",", "."));
  }
  if (/^-?\d+,\d+$/.test(limpo)) return Number(limpo.replace(",", "."));
  const numero = Number(limpo);
  return Number.isFinite(numero) ? numero : null;
}

function normalizarUnidade(unidade, padrao = "") {
  const u = String(unidade || "")
    .trim()
    .replace(/\s+/g, "")
    .toLowerCase();
  if (!u) return padrao;
  if (u === "%") return "%";
  if (u === "g/dl" || u === "gdl") return "g/dL";
  if (u === "mg/dl" || u === "mgdl") return "mg/dL";
  if (u === "u/l" || u === "ui/l" || u === "ul") return "U/L";
  if (u.includes("mm3") || u.includes("mm³") || u.includes("10^3")) return "/mm3";
  if (u === "mut/mb") return "mut/Mb";
  return unidade.trim() || padrao;
}

function ajustarEscala(numero, def, unidade, bruto) {
  if (!def.escalaMil || numero === null) return numero;
  if (unidade === "%") return numero;
  if (/10\^?3|x10\^?3/i.test(bruto)) return Math.round(numero * 1000);
  if (def.nome === "Plaquetas" && numero >= 100 && numero < 1000) return Math.round(numero * 1000);
  if (numero > 0 && numero < 100) return Math.round(numero * 1000);
  return numero;
}

function formatarNumero(numero, unidade) {
  if (numero === null) return "";
  if (unidade === "%") return numero.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  if (Math.abs(numero) >= 1000) return numero.toLocaleString("pt-BR", { maximumFractionDigits: 0 });
  if (Number.isInteger(numero)) return String(numero);
  return numero.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 });
}

function montarReferenciaIntervalo(match, def, unidadePreferida) {
  const unidade = normalizarUnidade(match[3] || unidadePreferida || def.unidade, def.unidade);
  const min = parseNumero(match[1]);
  const max = parseNumero(match[2]);
  return {
    texto: `${formatarNumero(min, unidade)} a ${formatarNumero(max, unidade)}`,
    min,
    max,
    unidade,
  };
}

function extrairIntervalosReferencia(segmento, def, unidadePreferida) {
  const referencias = [];
  let match;
  REFERENCE_RE_GLOBAL.lastIndex = 0;
  while ((match = REFERENCE_RE_GLOBAL.exec(segmento)) !== null) {
    const referencia = montarReferenciaIntervalo(match, def, unidadePreferida);
    if (referencia.min !== null && referencia.max !== null) referencias.push(referencia);
  }
  return referencias;
}

function extrairReferencia(segmento, def, unidadePreferida) {
  const match = segmento.match(REFERENCE_RE);
  if (match) {
    const referencia = montarReferenciaIntervalo(match, def, unidadePreferida);
    return { texto: referencia.texto, min: referencia.min, max: referencia.max };
  }

  const menorQue = segmento.match(new RegExp(`<\\s*(${NUMBER_TOKEN})\\s*(${UNIT_TOKEN})?`, "i"));
  if (menorQue) {
    const max = parseNumero(menorQue[1]);
    return { texto: `< ${formatarNumero(max, unidadePreferida || def.unidade)}`, max };
  }

  const maiorQue = segmento.match(new RegExp(`>\\s*(${NUMBER_TOKEN})\\s*(${UNIT_TOKEN})?`, "i"));
  if (maiorQue) {
    const min = parseNumero(maiorQue[1]);
    return { texto: `> ${formatarNumero(min, unidadePreferida || def.unidade)}`, min };
  }

  return {
    texto: def.referencia || "Conforme laudo",
    min: def.referenciaMin,
    max: def.referenciaMax,
  };
}

function removerReferencias(segmento) {
  return segmento
    .replace(new RegExp(`${NUMBER_TOKEN}\\s*(?:a|ate|ate|-|–)\\s*${NUMBER_TOKEN}\\s*${UNIT_TOKEN}?`, "gi"), " ")
    .replace(/\b(?:valor|intervalo)\s+de\s+refer[eê]ncia\b/gi, " ");
}

function extrairMedidas(segmento) {
  const medidas = [];
  const textoValor = removerReferencias(segmento);
  let match;
  MEASURE_RE.lastIndex = 0;
  while ((match = MEASURE_RE.exec(textoValor)) !== null) {
    const numero = parseNumero(match[1]);
    if (numero === null) continue;
    medidas.push({
      numero,
      bruto: match[0],
      unidade: normalizarUnidade(match[2] || ""),
      index: match.index,
    });
  }
  return medidas;
}

function statusValor(valor, referencia) {
  if (valor === null) return { status: "IDENTIFICADO", critico: false };
  if (typeof referencia.min === "number" && valor < referencia.min) return { status: "ABAIXO", critico: true };
  if (typeof referencia.max === "number" && valor > referencia.max) return { status: "ACIMA", critico: true };
  return { status: "NORMAL", critico: false };
}

function biomarcador(def, valor, unidade, referencia) {
  const status = statusValor(valor, referencia);
  return {
    nome: def.nome,
    valor: formatarNumero(valor, unidade || def.unidade),
    unidade: unidade || def.unidade || "",
    referencia: referencia.texto,
    valorNumerico: valor,
    status: status.status,
    critico: status.critico && def.criticidade !== "estavel",
    criticidade: def.criticidade,
  };
}

function extrairBiomarcadoresSemanticos(texto) {
  const resultados = [];

  for (const def of BIOMARKER_DEFS) {
    const segmentos = segmentosComAlias(texto, def.aliases);
    for (const segmento of segmentos) {
      const segmentoAlvo = recortarDepoisDoAlias(segmento, def.aliases);
      const medidas = extrairMedidas(segmentoAlvo);
      if (!medidas.length) continue;

      if (def.percentualAbsoluto) {
        const percentual = medidas.find((m) => m.unidade === "%" && m.numero <= 100);
        const absoluto = medidas.find((m) => m.unidade !== "%" && (m.numero >= 100 || m.unidade.includes("mm")));
        const referencias = extrairIntervalosReferencia(segmentoAlvo, def, def.unidade);
        if (percentual) {
          const referenciaPct =
            referencias.find((ref) => typeof ref.max === "number" && ref.max <= 100) ||
            extrairReferencia("", { ...def, referencia: "20 a 45", referenciaMin: 20, referenciaMax: 45 }, "%");
          resultados.push(biomarcador({ ...def, unidade: "%" }, percentual.numero, "%", referenciaPct));
        }
        if (absoluto) {
          const unidade = normalizarUnidade(absoluto.unidade, def.unidade);
          const valor = ajustarEscala(absoluto.numero, def, unidade, absoluto.bruto);
          const referenciaAbs =
            referencias.find((ref) => typeof ref.max === "number" && ref.max > 100) ||
            extrairReferencia("", def, unidade);
          resultados.push(biomarcador({ ...def, nome: `${def.nome} (abs.)` }, valor, unidade, referenciaAbs));
        }
        if (percentual || absoluto) break;
      } else {
        const medida = medidas.find((m) => m.unidade !== "%" || def.unidade === "%") ?? medidas[0];
        const unidade = normalizarUnidade(medida.unidade, def.unidade);
        const valor = ajustarEscala(medida.numero, def, unidade, medida.bruto);
        const referencia = extrairReferencia(segmentoAlvo, def, unidade);
        resultados.push(biomarcador(def, valor, unidade, referencia));
        break;
      }
    }
  }

  const vistos = new Set();
  return resultados.filter((item) => {
    const chave = `${item.nome}:${item.valor}:${item.unidade}`;
    if (vistos.has(chave)) return false;
    vistos.add(chave);
    return Boolean(item.valor);
  });
}

function classificarTipo(texto, biomarcadores) {
  const normalizado = normalizarTexto(texto);
  if (/\b(?:pet\s*-?\s*ct|suv\s*max|fdg|pet\/ct)\b/i.test(texto)) {
    return { tipoExame: "PET-CT", categoria: "Imagem" };
  }
  if (/\b(?:tomografia|ct scan|computed tomography|recist|laudo radiologico|laudo radiológico)\b/i.test(texto)) {
    return { tipoExame: "Tomografia (TC)", categoria: "Imagem" };
  }
  if (/\b(?:pd\s*-?\s*l1|pdl1)\b/i.test(texto)) return { tipoExame: "PD-L1", categoria: "Moleculares" };
  if (/\b(?:ctdna|ct dna|biopsia liquida|biópsia líquida)\b/i.test(texto)) return { tipoExame: "ctDNA", categoria: "Moleculares" };
  if (/\b(?:tmb|carga mutacional|tumor mutational burden)\b/i.test(texto)) return { tipoExame: "TMB", categoria: "Moleculares" };

  const hemograma = ["hemograma", "hemoglobina", "hematocrito", "leucocitos", "leucócitos", "plaquetas", "neutrofilos", "linfocitos"].some((termo) =>
    normalizado.includes(normalizarTexto(termo)),
  );
  if (hemograma || biomarcadores.some((b) => ["Hemoglobina", "Leucócitos", "Plaquetas"].includes(b.nome))) {
    return { tipoExame: "Hemograma completo", categoria: "Laboratoriais" };
  }
  if (biomarcadores.length) return { tipoExame: "Painel laboratorial", categoria: "Laboratoriais" };
  return { tipoExame: TIPO_NAO_IDENTIFICADO, categoria: "Outro" };
}

function analisarConteudo(payload) {
  const texto = prepararTextoClinico(payload.extractedText);
  const biomarcadores = extrairBiomarcadoresSemanticos(texto);
  const classificacao = classificarTipo(texto, biomarcadores);
  return {
    texto,
    biomarcadores,
    ...classificacao,
  };
}

function montarRespostaBase({ ehExameMedico, confianca, motivo, criteriosAtendidos, agente }, analise) {
  return {
    ehExameMedico,
    confianca: Math.max(0, Math.min(1, confianca)),
    motivo,
    criteriosAtendidos,
    agente,
    tipoExame: analise.tipoExame,
    categoria: analise.categoria,
    biomarcadores: analise.biomarcadores,
    structuredData: {
      tipo_exame: analise.tipoExame,
      tipoExame: analise.tipoExame,
      categoria: analise.categoria,
      biomarcadores: analise.biomarcadores,
      fonte_classificacao: agente,
    },
  };
}

function pontuarHeuristica(payload, analise) {
  const texto = analise.texto.slice(0, 12000);
  const detalhes = [];
  let score = 0;

  for (const criterio of CRITERIA) {
    if (criterio.pattern.test(texto)) {
      score += criterio.weight;
      detalhes.push(criterio.id);
    }
  }

  const sinaisValidacao = Array.isArray(payload.sinaisValidacao) ? payload.sinaisValidacao : [];
  const biomarcadoresEntrada = Array.isArray(payload.biomarcadores) ? payload.biomarcadores : [];
  const negativos = NON_MEDICAL_PATTERNS.filter((item) => item.pattern.test(texto)).map((item) => item.id);
  const temExameSuportado = analiseTemExameSuportado(analise, payload) || biomarcadoresEntrada.length > 0;

  if (payload.dicom) {
    score += 4;
    detalhes.push("dicom");
  }
  if (payload.mimeType?.startsWith("image/") || ["jpg", "jpeg", "png", "tiff", "tif", "dcm"].includes(payload.extensao)) {
    score += 1;
    detalhes.push("formato_imagem");
  }
  if (payload.mimeType === "application/pdf" || payload.extensao === "pdf") {
    score += 1;
    detalhes.push("formato_pdf");
  }
  if (sinaisValidacao.length) {
    score += 2;
    detalhes.push("sinais_extracao_cliente");
  }
  if (biomarcadoresEntrada.length || analise.biomarcadores.length) {
    score += 3;
    detalhes.push("biomarcadores_estruturados");
  }
  if (temExameSuportado) {
    score += 2;
    detalhes.push("exame_suportado");
  }

  const criteriosClinicos = detalhes.filter((id) => !["formato_pdf", "formato_imagem"].includes(id));
  const scoreNegativo = negativos.length;
  const ehExame =
    temExameSuportado &&
    (criteriosClinicos.length >= 2 ||
      (criteriosClinicos.length >= 1 && score >= 4) ||
      payload.dicom ||
      detalhes.includes("biomarcadores_estruturados"));

  if (!ehExame && scoreNegativo > 0 && criteriosClinicos.length === 0) {
    return montarRespostaBase(
      {
        ehExameMedico: false,
        confianca: 0.9,
        motivo: `Documento rejeitado: sinais de arquivo não clínico (${negativos.join(", ")}).`,
        criteriosAtendidos: [...detalhes, ...negativos.map((id) => `nao_medico_${id}`)],
        agente: "heuristica_clinica_semantica",
      },
      analise,
    );
  }

  if (!ehExame && criteriosClinicos.length === 0) {
    return montarRespostaBase(
      {
        ehExameMedico: false,
        confianca: 0.85,
        motivo: "Nenhum indicador clínico identificado no conteúdo analisado.",
        criteriosAtendidos: detalhes,
        agente: "heuristica_clinica_semantica",
      },
      analise,
    );
  }

  if (!ehExame && !temExameSuportado) {
    return montarRespostaBase(
      {
        ehExameMedico: false,
        confianca: 0.78,
        motivo: "Conteúdo clínico genérico encontrado, mas nenhum exame suportado foi identificado para digitalização.",
        criteriosAtendidos: detalhes,
        agente: "heuristica_clinica_semantica",
      },
      analise,
    );
  }

  const confianca = Math.min(0.97, Math.max(0.35, score / 9));
  return montarRespostaBase(
    {
      ehExameMedico: ehExame,
      confianca,
      motivo: ehExame
        ? `Classificado como exame médico (${criteriosClinicos.join(", ") || "evidências clínicas"}).`
        : `Conteúdo insuficiente para confirmar exame médico (pontuação ${score}/9).`,
      criteriosAtendidos: detalhes,
      agente: "heuristica_clinica_semantica",
    },
    analise,
  );
}

function extrairJson(texto) {
  if (!texto) return null;
  try {
    return JSON.parse(texto);
  } catch {
    const match = String(texto).match(/\{[\s\S]*\}/);
    if (!match) return null;
    return JSON.parse(match[0]);
  }
}

function normalizarBiomarcadoresIa(valor) {
  if (!Array.isArray(valor)) return [];
  return valor
    .map((item) => {
      const nome = String(item?.nome || item?.name || "").trim();
      const bruto = item?.valor ?? item?.value;
      const valorTexto = bruto === undefined || bruto === null ? "" : String(bruto).trim();
      if (!nome || !valorTexto) return null;
      return {
        nome,
        valor: valorTexto,
        unidade: String(item?.unidade || item?.unit || "").trim(),
        referencia: String(item?.referencia || item?.reference || "Conforme laudo").trim(),
        status: item?.status || "IDENTIFICADO",
        critico: Boolean(item?.critico),
        criticidade: item?.criticidade || "atencao",
      };
    })
    .filter(Boolean);
}

async function classificarComOllama(payload, analiseLocal) {
  if (env.NODE_ENV === "test") return null;
  const baseUrl = env.OLLAMA_BASE_URL;
  const modelo = env.OLLAMA_MODEL;
  if (!baseUrl || !modelo) return null;

  const texto = analiseLocal.texto.slice(0, 9000);
  if (!texto && !payload.dicom) return null;

  const examesSuportados = SUPPORTED_EXAMS.map((exame) => `${exame.name} (${exame.category})`).join("; ");

  const prompt = `Você e um agente gratuito/local de triagem de documentos clínicos oncologicos.
Responda somente JSON válido no formato:
{"ehExameMedico":boolean,"confianca":number,"motivo":string,"criteriosAtendidos":string[],"tipoExame":string,"categoria":"Laboratoriais|Moleculares|Imagem|Outro","biomarcadores":[{"nome":string,"valor":string,"unidade":string,"referência":string,"status":"NORMAL|ABAIXO|ACIMA|IDENTIFICADO"}]}

Você deve agir como validador estrito antes de digitalizar.
Aceite somente se o documento for um destes exames suportados: ${examesSuportados}.
Rejeite arquivos Word/DOCX, PDFs ou imagens que tenham apenas texto genérico, histórico, contrato, currículo, anotacao, pedido, receita, relatório administrativo ou texto médico sem resultado de exame suportado.
Para Laboratoriais e Moleculares, marque ehExameMedico=true somente quando conseguir extrair pelo menos um biomarcador/resultado real com valor, status textual relevante ou identificação molecular.
Para Imagem, aceite somente laudo ou metadados de Tomografia (TC) ou PET-CT com achado/conteúdo radiológico reconhecível.
Nunca classifique como "Laudo médico" genérico. Se não for um exame suportado, use {"ehExameMedico":false,"categoria":"Outro","tipoExame":"Não identificado","biomarcadores":[]}.
Quando houver hemograma, separe porcentual e valor absoluto de linfocitos/neutrofilos quando ambos aparecerem.

Metadados: ${JSON.stringify({
    fileName: payload.fileName,
    mimeType: payload.mimeType,
    extensao: payload.extensao,
    dicom: payload.dicom,
    fonteTexto: payload.fonteTexto,
  })}

Análise local preliminar: ${JSON.stringify({
    tipoExame: analiseLocal.tipoExame,
    categoria: analiseLocal.categoria,
    biomarcadores: analiseLocal.biomarcadores,
  })}

Texto extraido:
"""
${texto}
"""`;

  const response = await fetch(`${baseUrl.replace(/\/$/, "")}/api/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.timeout(env.OLLAMA_TIMEOUT_MS),
    body: JSON.stringify({
      model: modelo,
      prompt,
      stream: false,
      format: "json",
      options: { temperature: 0.1, num_predict: 900 },
    }),
  });

  if (!response.ok) {
    logger.warn("Ollama medical exam classifier failed", { status: response.status });
    return null;
  }

  const body = await response.json();
  const parsed = extrairJson(body.response);
  if (!parsed) return null;

  const biomarcadoresIa = normalizarBiomarcadoresIa(parsed.biomarcadores);
  const analise = {
    ...analiseLocal,
    tipoExame: String(parsed.tipoExame || analiseLocal.tipoExame),
    categoria: String(parsed.categoria || analiseLocal.categoria),
    biomarcadores: biomarcadoresIa.length ? biomarcadoresIa : analiseLocal.biomarcadores,
  };
  const iaAceitou = Boolean(parsed.ehExameMedico);
  const exameSuportado = analiseTemExameSuportado(analise, payload);
  const exigeDadoEstruturado = analise.categoria !== "Imagem" && !payload.dicom;
  const temDadoEstruturado = analise.biomarcadores.length > 0 || analise.categoria === "Imagem" || payload.dicom;
  const aceitaComGuardrails = iaAceitou && exameSuportado && (!exigeDadoEstruturado || temDadoEstruturado);
  const motivoGuardrail = !exameSuportado
    ? "Ollama rejeitado pelo guardrail: nenhum exame suportado foi identificado."
    : exigeDadoEstruturado && !temDadoEstruturado
      ? "Ollama rejeitado pelo guardrail: exame laboratorial/molecular sem dado estruturado extraivel."
      : String(parsed.motivo || "Classificação por Ollama local.");

  return montarRespostaBase(
    {
      ehExameMedico: aceitaComGuardrails,
      confianca: aceitaComGuardrails
        ? (typeof parsed.confianca === "number" ? parsed.confianca : 0.75)
        : Math.max(0.7, typeof parsed.confianca === "number" ? parsed.confianca : 0.75),
      motivo: motivoGuardrail,
      criteriosAtendidos: [
        ...(Array.isArray(parsed.criteriosAtendidos) ? parsed.criteriosAtendidos : []),
        ...(exameSuportado ? ["exame_suportado"] : ["exame_nao_suportado"]),
      ],
      agente: "ollama_local",
    },
    analise,
  );
}

function deveConsultarOllama(classificacaoLocal, analiseLocal, payload) {
  if (classificacaoLocal.agente === "ollama_local") return false;
  if (env.NODE_ENV === "test") return false;
  if (!env.OLLAMA_BASE_URL || !env.OLLAMA_MODEL) return false;
  if (!analiseLocal.texto && !payload?.dicom) return false;
  return true;
}

/**
 * Agente de classificacao: Ollama local quando disponivel; heuristica clinica semantica como fallback gratuito.
 * Com IA ativa, a resposta do agente passa por guardrails de catalogo para evitar "laudo" generico.
 */
export async function classificarExameMedico(payloadBruto) {
  const payload = normalizarEntrada(payloadBruto);
  const analise = analisarConteudo(payload);
  const heuristica = pontuarHeuristica(payload, analise);

  if (deveConsultarOllama(heuristica, analise, payload)) {
    try {
      const ia = await classificarComOllama(payload, analise);
      if (ia) return ia;
    } catch (erro) {
      logger.warn("Medical exam Ollama classifier unavailable", { message: erro.message });
    }
  }

  const temSinaisCliente = Array.isArray(payload.sinaisValidacao) && payload.sinaisValidacao.length > 0;
  const formatoClinicoTipico =
    payload.dicom ||
    payload.extensao === "pdf" ||
    payload.mimeType === "application/pdf" ||
    payload.mimeType?.startsWith("image/");

  if (!heuristica.ehExameMedico && formatoClinicoTipico && (temSinaisCliente || payload.dicom)) {
    return {
      ...heuristica,
      ehExameMedico: true,
      confianca: Math.max(heuristica.confianca, 0.45),
      motivo: `${heuristica.motivo} Arquivo em formato típico de exame aceito para revisão médica.`,
      agente: "heuristica_clinica_leniente",
    };
  }

  return heuristica;
}

export function deveRejeitarUpload(classificacao) {
  return !classificacao.ehExameMedico && classificacao.confianca >= 0.55;
}
