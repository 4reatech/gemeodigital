import type { DocumentoPacienteApi } from './api';
import type { SecaoDigitalizada } from './clinicalDocument';

export type DirecaoVariacao = 'subiu' | 'desceu' | 'estavel' | 'novo' | 'sem_anterior';

export type LinhaComparacaoExame = {
  biomarcador: string;
  exameCodigo: string;
  exameNome: string;
  valorAtual: string;
  valorAnterior: string;
  unidade: string;
  variacaoPercentual: number | null;
  direcao: DirecaoVariacao;
  referencia?: string;
  statusAtual?: string;
};

export function parseStructuredData(documento: DocumentoPacienteApi | undefined): Record<string, unknown> | null {
  const bruto = documento?.structured_data;
  if (!bruto) return null;
  if (typeof bruto === 'string') {
    try {
      return JSON.parse(bruto) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
  return bruto as Record<string, unknown>;
}

export function secoesDoDocumento(documento: DocumentoPacienteApi | undefined): SecaoDigitalizada[] {
  const dados = parseStructuredData(documento);
  return (dados?.secoes_digitalizadas as SecaoDigitalizada[] | undefined) || [];
}

function valorNumerico(valor: unknown) {
  const texto = String(valor ?? '').replace(',', '.');
  const match = texto.match(/-?\d+(\.\d+)?/);
  if (!match) return null;
  const numero = Number(match[0]);
  return Number.isFinite(numero) ? numero : null;
}

function tipoExameDocumento(documento: DocumentoPacienteApi) {
  const dados = parseStructuredData(documento);
  return String(dados?.tipo_exame || dados?.tipoExame || '');
}

function chaveComparacao(exameCodigo: string, nome: string) {
  return `${exameCodigo}::${nome}`.toLowerCase();
}

export function compararDocumentoComAnterior(
  documentoAtual: DocumentoPacienteApi,
  documentos: DocumentoPacienteApi[],
): { documentoAnterior: DocumentoPacienteApi | null; linhas: LinhaComparacaoExame[] } {
  const ordenados = [...documentos]
    .filter((doc) => doc.processing_status === 'processed')
    .sort((a, b) => new Date(b.uploaded_at).getTime() - new Date(a.uploaded_at).getTime());

  const indiceAtual = ordenados.findIndex((doc) => doc.id === documentoAtual.id);
  const tipoAtual = tipoExameDocumento(documentoAtual);
  const candidatosAnteriores = indiceAtual >= 0
    ? ordenados.slice(indiceAtual + 1)
    : ordenados.filter((doc) => doc.id !== documentoAtual.id);

  const secoesAtuais = new Set(secoesDoDocumento(documentoAtual).map((s) => s.codigo));

  const documentoAnterior = candidatosAnteriores.find((doc) => {
    const tipoAnterior = tipoExameDocumento(doc);
    if (tipoAtual && tipoAnterior && tipoAtual === tipoAnterior) return true;
    return secoesDoDocumento(doc).some((secao) => secoesAtuais.has(secao.codigo));
  }) || candidatosAnteriores[0] || null;

  if (!documentoAnterior) {
    return { documentoAnterior: null, linhas: [] };
  }

  const mapaAnterior = new Map<string, { valor: string; unidade: string; referencia?: string }>();
  (documentoAnterior.extracted_biomarkers || []).forEach((item) => {
    const nome = String(item.nome || item.name || '');
    const codigo = String(item.exame_codigo || 'geral');
    if (!nome) return;
    mapaAnterior.set(chaveComparacao(codigo, nome), {
      valor: String(item.valor || item.value || '-'),
      unidade: String(item.unidade || item.unit || ''),
      referencia: String(item.referencia || item.reference || ''),
    });
  });

  const linhas: LinhaComparacaoExame[] = [];

  (documentoAtual.extracted_biomarkers || []).forEach((item) => {
    const nome = String(item.nome || item.name || '');
    const codigo = String(item.exame_codigo || 'geral');
    const exameNome = String(item.exame_nome || nome);
    const valorAtual = String(item.valor || item.value || '-');
    const unidade = String(item.unidade || item.unit || '');
    const anterior = mapaAnterior.get(chaveComparacao(codigo, nome));

    if (!anterior) {
      linhas.push({
        biomarcador: nome,
        exameCodigo: codigo,
        exameNome,
        valorAtual,
        valorAnterior: '—',
        unidade,
        variacaoPercentual: null,
        direcao: 'novo',
        referencia: String(item.referencia || item.reference || ''),
        statusAtual: String(item.status || ''),
      });
      return;
    }

    const numeroAtual = valorNumerico(valorAtual);
    const numeroAnterior = valorNumerico(anterior.valor);
    let direcao: DirecaoVariacao = 'sem_anterior';
    let variacaoPercentual: number | null = null;

    if (numeroAtual !== null && numeroAnterior !== null) {
      const diferenca = numeroAtual - numeroAnterior;
      variacaoPercentual = numeroAnterior !== 0 ? (diferenca / numeroAnterior) * 100 : null;
      if (variacaoPercentual !== null && Math.abs(variacaoPercentual) < 1) direcao = 'estavel';
      else if (diferenca > 0) direcao = 'subiu';
      else if (diferenca < 0) direcao = 'desceu';
      else direcao = 'estavel';
    }

    linhas.push({
      biomarcador: nome,
      exameCodigo: codigo,
      exameNome,
      valorAtual,
      valorAnterior: anterior.valor,
      unidade,
      variacaoPercentual,
      direcao,
      referencia: String(item.referencia || item.reference || ''),
      statusAtual: String(item.status || ''),
    });
  });

  return { documentoAnterior, linhas };
}
