import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();
const SOURCE_ROOTS = ['src', 'backend'];
const SOURCE_EXTENSIONS = new Set(['.js', '.jsx', '.ts', '.tsx']);
const IGNORED_DIRECTORIES = new Set(['coverage', 'dist', 'node_modules']);
const DISPLAY_ATTRIBUTES = new Set(['alt', 'aria-label', 'confirmText', 'description', 'helper', 'label', 'placeholder', 'subtitle', 'title']);
const SKIPPED_PROPERTIES = new Set([
  'alias', 'aliases', 'category', 'categoria', 'code', 'codigo', 'criticidade', 'id', 'key',
  'method', 'name', 'origin', 'path', 'route', 'severity', 'source', 'status', 'tipo', 'type',
  'professional_type', 'access_level', 'role', 'to', 'unit', 'unidade', 'url', 'value', 'zone',
]);
const MATCHING_METHODS = new Set(['endsWith', 'includes', 'indexOf', 'localeCompare', 'match', 'search', 'startsWith']);
const INTERNAL_SINGLE_VALUES = new Set([
  'atenção', 'clínico', 'configurações', 'crítico', 'estável', 'histórico', 'médico',
  'oncológico', 'relatórios', 'revisão', 'risco-biológico', 'simulação',
]);
const TECHNICAL_EXACT_VALUES = new Map([
  ['atenção', 'atencao'], ['classificação', 'classificacao'], ['clínico', 'clinico'], ['Crítica', 'Critica'],
  ['concluída', 'concluida'], ['extração', 'extracao'], ['farmácia', 'farmacia'],
  ['configurações', 'configuracoes'], ['crítico', 'critico'], ['estável', 'estavel'],
  ['histórico', 'historico'], ['médico', 'medico'], ['médio', 'medio'], ['nível', 'nivel'],
  ['nutrição', 'nutricao'], ['oncológico', 'oncologico'], ['progressão', 'progressao'],
  ['relatórios', 'relatorios'], ['revisão', 'revisao'], ['risco-biológico', 'risco-biologico'],
  ['simulação', 'simulacao'], ['título', 'titulo'], ['validação', 'validacao'], ['válido', 'valido'],
  ['variáveis', 'variaveis'],
]);

const WORDS = new Map(Object.entries({
  Nao: 'Não', nao: 'não', Ha: 'Há', ha: 'há',
  Apos: 'Após', apos: 'após', Ate: 'Até', ate: 'até', Ja: 'Já', ja: 'já',
  So: 'Só', so: 'só', Sera: 'Será', sera: 'será', Serao: 'Serão', serao: 'serão',
  Acao: 'Ação', acao: 'ação', Acoes: 'Ações', acoes: 'ações',
  Analise: 'Análise', analise: 'análise', Atencao: 'Atenção', atencao: 'atenção',
  Avaliacao: 'Avaliação', avaliacao: 'avaliação', Beneficio: 'Benefício', beneficio: 'benefício',
  Atualizacao: 'Atualização', atualizacao: 'atualização', Aplicavel: 'Aplicável', aplicavel: 'aplicável',
  Aplicacao: 'Aplicação', aplicacao: 'aplicação', Ascensao: 'Ascensão', ascensao: 'ascensão',
  Biologico: 'Biológico', biologico: 'biológico', Biologica: 'Biológica', biologica: 'biológica',
  Cancer: 'Câncer', cancer: 'câncer', Clinica: 'Clínica', clinica: 'clínica',
  Clinicas: 'Clínicas', clinicas: 'clínicas', Clinico: 'Clínico', clinico: 'clínico',
  Clinicos: 'Clínicos', clinicos: 'clínicos', Classificacao: 'Classificação', classificacao: 'classificação',
  Confianca: 'Confiança', confianca: 'confiança', Configuracoes: 'Configurações', configuracoes: 'configurações',
  Confirmacao: 'Confirmação', confirmacao: 'confirmação', Conteudo: 'Conteúdo', conteudo: 'conteúdo',
  Coordenacao: 'Coordenação', coordenacao: 'coordenação', Criterio: 'Critério', criterio: 'critério',
  Criterios: 'Critérios', criterios: 'critérios', Criticas: 'Críticas', criticas: 'críticas',
  Curriculo: 'Currículo', curriculo: 'currículo',
  Critica: 'Crítica', critica: 'crítica', Critico: 'Crítico', critico: 'crítico',
  Decisao: 'Decisão', decisao: 'decisão', Diagnostico: 'Diagnóstico', diagnostico: 'diagnóstico',
  Digitalizacao: 'Digitalização', digitalizacao: 'digitalização', Disponivel: 'Disponível', disponivel: 'disponível',
  Disponiveis: 'Disponíveis', disponiveis: 'disponíveis', Dinamico: 'Dinâmico', dinamico: 'dinâmico',
  Emergencia: 'Emergência', emergencia: 'emergência', Estagio: 'Estágio', estagio: 'estágio',
  Estavel: 'Estável', estavel: 'estável', Estratificacao: 'Estratificação', estratificacao: 'estratificação',
  Evidencia: 'Evidência', evidencia: 'evidência', Evidencias: 'Evidências', evidencias: 'evidências',
  Evolucao: 'Evolução', evolucao: 'evolução', Funcao: 'Função', funcao: 'função',
  Falencia: 'Falência', falencia: 'falência',
  Favoravel: 'Favorável', favoravel: 'favorável', Fisiologico: 'Fisiológico', fisiologico: 'fisiológico',
  Grafico: 'Gráfico', grafico: 'gráfico',
  Generico: 'Genérico', generico: 'genérico', Hepatica: 'Hepática', hepatica: 'hepática',
  Historico: 'Histórico', historico: 'histórico', Invalida: 'Inválida', invalida: 'inválida',
  Hepaticas: 'Hepáticas', hepaticas: 'hepáticas', Hematologicas: 'Hematológicas', hematologicas: 'hematológicas',
  Inflamatorios: 'Inflamatórios', inflamatorios: 'inflamatórios', Inicio: 'Início', inicio: 'início',
  Interacao: 'Interação', interacao: 'interação', Instituicao: 'Instituição', instituicao: 'instituição',
  Identificacao: 'Identificação', identificacao: 'identificação', Indicacao: 'Indicação', indicacao: 'indicação',
  Informacao: 'Informação', informacao: 'informação', Informacoes: 'Informações', informacoes: 'informações',
  Intencao: 'Intenção', intencao: 'intenção', Interpretacao: 'Interpretação', interpretacao: 'interpretação',
  Medica: 'Médica', medica: 'médica', Medico: 'Médico', medico: 'médico',
  Medicos: 'Médicos', medicos: 'médicos', Minimo: 'Mínimo', minimo: 'mínimo',
  Media: 'Média', media: 'média', Medio: 'Médio', medio: 'médio', Metabolicos: 'Metabólicos', metabolicos: 'metabólicos',
  Mensuravel: 'Mensurável', mensuravel: 'mensurável', Mudancas: 'Mudanças', mudancas: 'mudanças',
  Minimos: 'Mínimos', minimos: 'mínimos', Necessaria: 'Necessária', necessaria: 'necessária',
  Necessario: 'Necessário', necessario: 'necessário', Numero: 'Número', numero: 'número',
  Nauseas: 'Náuseas', nauseas: 'náuseas', Nivel: 'Nível', nivel: 'nível',
  Numerico: 'Numérico', numerico: 'numérico', Numeros: 'Números', numeros: 'números',
  Obrigatoria: 'Obrigatória', obrigatoria: 'obrigatória', Obrigatorio: 'Obrigatório', obrigatorio: 'obrigatório',
  Obrigatorios: 'Obrigatórios', obrigatorios: 'obrigatórios', Observacao: 'Observação', observacao: 'observação',
  Observacoes: 'Observações', observacoes: 'observações', Orientacoes: 'Orientações', orientacoes: 'orientações',
  Oncologico: 'Oncológico', oncologico: 'oncológico', Oncologica: 'Oncológica', oncologica: 'oncológica',
  Operacao: 'Operação', operacao: 'operação', Orgao: 'Órgão', orgao: 'órgão',
  Pagina: 'Página', pagina: 'página', Parametro: 'Parâmetro', parametro: 'parâmetro',
  Padrao: 'Padrão', padrao: 'padrão', Personalizacao: 'Personalização', personalizacao: 'personalização',
  Plantao: 'Plantão', plantao: 'plantão', Pontuacao: 'Pontuação', pontuacao: 'pontuação',
  Parametrica: 'Paramétrica', parametrica: 'paramétrica', Prontidao: 'Prontidão', prontidao: 'prontidão',
  Parametros: 'Parâmetros', parametros: 'parâmetros', Pendencia: 'Pendência', pendencia: 'pendência',
  Pendencias: 'Pendências', pendencias: 'pendências', Possivel: 'Possível', possivel: 'possível',
  Previsao: 'Previsão', previsao: 'previsão', Projecao: 'Projeção', projecao: 'projeção',
  Preparacao: 'Preparação', preparacao: 'preparação', Proximas: 'Próximas', proximas: 'próximas',
  Priorizacao: 'Priorização', priorizacao: 'priorização', Progressao: 'Progressão', progressao: 'progressão',
  Proxima: 'Próxima', proxima: 'próxima', Proximo: 'Próximo', proximo: 'próximo',
  Rapida: 'Rápida', rapida: 'rápida', Relatorio: 'Relatório', relatorio: 'relatório',
  Raciocinio: 'Raciocínio', raciocinio: 'raciocínio', Radiologico: 'Radiológico', radiologico: 'radiológico',
  Reavaliacao: 'Reavaliação', reavaliacao: 'reavaliação', Reconhecivel: 'Reconhecível', reconhecivel: 'reconhecível',
  Redefinicao: 'Redefinição', redefinicao: 'redefinição', Referencia: 'Referência', referencia: 'referência',
  Reuniao: 'Reunião', reuniao: 'reunião', Recomecar: 'Recomeçar', recomecar: 'recomeçar',
  Relatorios: 'Relatórios', relatorios: 'relatórios', Revisao: 'Revisão', revisao: 'revisão',
  Seguranca: 'Segurança', seguranca: 'segurança', Simulacao: 'Simulação', simulacao: 'simulação',
  Sessao: 'Sessão', sessao: 'sessão', Sugestoes: 'Sugestões', sugestoes: 'sugestões',
  Sitio: 'Sítio', sitio: 'sítio', Series: 'Séries', series: 'séries',
  Tendencia: 'Tendência', tendencia: 'tendência', Torax: 'Tórax', torax: 'tórax',
  Terapeutico: 'Terapêutico', terapeutico: 'terapêutico', Tipico: 'Típico', tipico: 'típico',
  Titulo: 'Título', titulo: 'título',
  Ultima: 'Última', ultima: 'última', Ultimo: 'Último', ultimo: 'último',
  Usuario: 'Usuário', usuario: 'usuário', Variacao: 'Variação', variacao: 'variação',
  Valido: 'Válido', valido: 'válido', Vigilancia: 'Vigilância', vigilancia: 'vigilância',
  Variaveis: 'Variáveis', variaveis: 'variáveis', Voce: 'Você', voce: 'você',
  Portugues: 'Português', portugues: 'português', Maximo: 'Máximo', maximo: 'máximo',
  Distancia: 'Distância', distancia: 'distância', Lesao: 'Lesão', lesao: 'lesão',
  Orgaos: 'Órgãos', orgaos: 'órgãos', Farmacia: 'Farmácia', farmacia: 'farmácia',
  Nutricao: 'Nutrição', nutricao: 'nutrição', Concluida: 'Concluída', concluida: 'concluída',
  Anatomopatologicos: 'Anatomopatológicos', anatomopatologicos: 'anatomopatológicos',
  Automatica: 'Automática', automatica: 'automática', Intercorrencias: 'Intercorrências', intercorrencias: 'intercorrências',
  Intervencao: 'Intervenção', intervencao: 'intervenção', Extracao: 'Extração', extracao: 'extração',
  Avancados: 'Avançados', avancados: 'avançados',
  Validacao: 'Validação', validacao: 'validação', Variancia: 'Variância', variancia: 'variância',
  Vinculo: 'Vínculo', vinculo: 'vínculo', Vinculos: 'Vínculos', vinculos: 'vínculos',
}));

function normalizeText(value) {
  let result = value;
  for (const [plain, accented] of WORDS) {
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}_])${plain}(?![\\p{L}\\p{N}_])`, 'gu');
    result = result.replace(pattern, accented);
  }
  result = result
    .replace(/\bpre-requisitos\b/giu, (word) => word[0] === 'P' ? 'Pré-requisitos' : 'pré-requisitos')
    .replace(/\bpre-simulacao\b/giu, (word) => word[0] === 'P' ? 'Pré-simulação' : 'pré-simulação')
    .replace(/\bpos-adjuvancia\b/giu, (word) => word[0] === 'P' ? 'Pós-adjuvância' : 'pós-adjuvância');
  return result;
}

function restoreTechnicalText(value) {
  let result = value;
  for (const [plain, accented] of WORDS) {
    const pattern = new RegExp(`(?<![\\p{L}\\p{N}_])${accented}(?![\\p{L}\\p{N}_])`, 'gu');
    result = result.replace(pattern, plain);
  }
  return result
    .replace(/\bpré-requisitos\b/giu, 'pre-requisitos')
    .replace(/\bpré-simulação\b/giu, 'pre-simulacao')
    .replace(/\bpós-adjuvância\b/giu, 'pos-adjuvancia');
}

function restoreExactTechnicalLiterals(source) {
  let result = source;
  for (const [accented, plain] of TECHNICAL_EXACT_VALUES) {
    result = result
      .replaceAll(`'${accented}'`, `'${plain}'`)
      .replaceAll(`"${accented}"`, `"${plain}"`);
  }
  return result
    .replaceAll('médico@', 'medico@')
    .replaceAll('"confiança":', '"confianca":');
}

function isForcedTechnicalValue(value) {
  return INTERNAL_SINGLE_VALUES.has(value)
    || value.startsWith('/')
    || value.startsWith('gemeo-')
    || value.includes('@')
    || value.includes('__')
    || (!value.includes(' ') && /[_-]/u.test(value));
}

function propertyName(node) {
  if (!node) return '';
  if (ts.isIdentifier(node) || ts.isStringLiteral(node)) return node.text;
  return '';
}

function isMatchingArgument(node) {
  const call = node.parent;
  if (!ts.isCallExpression(call) || !call.arguments.includes(node)) return false;
  const expression = call.expression;
  return ts.isPropertyAccessExpression(expression) && MATCHING_METHODS.has(expression.name.text);
}

function isComparisonBinary(node) {
  if (!ts.isBinaryExpression(node)) return false;
  return [
    ts.SyntaxKind.EqualsEqualsToken,
    ts.SyntaxKind.EqualsEqualsEqualsToken,
    ts.SyntaxKind.ExclamationEqualsToken,
    ts.SyntaxKind.ExclamationEqualsEqualsToken,
    ts.SyntaxKind.LessThanToken,
    ts.SyntaxKind.LessThanEqualsToken,
    ts.SyntaxKind.GreaterThanToken,
    ts.SyntaxKind.GreaterThanEqualsToken,
  ].includes(node.operatorToken.kind);
}

function shouldNormalizeString(node) {
  const parent = node.parent;
  const attribute = enclosingJsxAttribute(node);
  if (attribute) return DISPLAY_ATTRIBUTES.has(attribute.name.text);
  if (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent)) return false;
  if (ts.isLiteralTypeNode(parent)) return false;
  if (ts.isPropertyAssignment(parent) && parent.name === node) return false;
  if (ts.isJsxAttribute(parent)) return DISPLAY_ATTRIBUTES.has(parent.name.text);
  if (ts.isPropertyAssignment(parent) && SKIPPED_PROPERTIES.has(propertyName(parent.name))) return false;
  if (isComparisonBinary(parent) || ts.isCaseClause(parent) || isMatchingArgument(node)) return false;
  return true;
}

function enclosingJsxAttribute(node) {
  let current = node.parent;
  while (current && !ts.isSourceFile(current)) {
    if (ts.isJsxAttribute(current)) return current;
    current = current.parent;
  }
  return null;
}

function shouldNormalizeTemplate(node) {
  const attribute = enclosingJsxAttribute(node);
  return !attribute || DISPLAY_ATTRIBUTES.has(attribute.name.text);
}

function scriptKind(file) {
  if (file.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (file.endsWith('.jsx')) return ts.ScriptKind.JSX;
  if (file.endsWith('.ts')) return ts.ScriptKind.TS;
  return ts.ScriptKind.JS;
}

function collectReplacements(file, source) {
  const sourceFile = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, scriptKind(file));
  const replacements = [];
  const add = (start, end, normalize = true) => {
    const original = source.slice(start, end);
    const normalized = normalize && !isForcedTechnicalValue(original)
      ? normalizeText(original)
      : restoreTechnicalText(original);
    if (normalized !== original) replacements.push({ start, end, normalized });
  };

  const visit = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      add(node.getStart(sourceFile) + 1, node.getEnd() - 1, shouldNormalizeString(node));
    } else if (ts.isJsxText(node)) {
      add(node.getStart(sourceFile), node.getEnd());
    } else if (ts.isTemplateHead(node)) {
      add(node.getStart(sourceFile) + 1, node.getEnd() - 2, shouldNormalizeTemplate(node));
    } else if (ts.isTemplateMiddle(node)) {
      add(node.getStart(sourceFile) + 1, node.getEnd() - 2, shouldNormalizeTemplate(node));
    } else if (ts.isTemplateTail(node)) {
      add(node.getStart(sourceFile) + 1, node.getEnd() - 1, shouldNormalizeTemplate(node));
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return replacements;
}

async function collectFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isDirectory() && IGNORED_DIRECTORIES.has(entry.name)) continue;
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectFiles(absolutePath));
    else if (SOURCE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) files.push(absolutePath);
  }
  return files;
}

const files = [];
for (const sourceRoot of SOURCE_ROOTS) files.push(...await collectFiles(path.join(ROOT, sourceRoot)));
const changed = [];
for (const file of files) {
  const original = await readFile(file, 'utf8');
  const replacements = collectReplacements(file, original).sort((a, b) => b.start - a.start);
  let normalized = original;
  for (const replacement of replacements) {
    normalized = normalized.slice(0, replacement.start) + replacement.normalized + normalized.slice(replacement.end);
  }
  normalized = restoreExactTechnicalLiterals(normalized);
  if (normalized === original) continue;
  await writeFile(file, normalized, 'utf8');
  changed.push(path.relative(ROOT, file));
}

for (const document of ['README.md', 'GERACAO_ATUAL_GEMEO_DIGITAL.md', 'DOCS.md']) {
  const file = path.join(ROOT, document);
  try {
    const original = await readFile(file, 'utf8');
    const normalized = normalizeText(original);
    if (normalized !== original) {
      await writeFile(file, normalized, 'utf8');
      changed.push(document);
    }
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
}

console.log(`Arquivos com textos normalizados: ${changed.length}`);
for (const file of changed) console.log(file);
