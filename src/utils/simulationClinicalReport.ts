import type { Paciente } from '../types/paciente';
import type { SimulationSummary, SimulationTreatment } from '../types/simulacao';

export type InterpretacaoPacienteSimulacao = {
  sinteseClinica: string;
  leituraComparativa: string;
  explicacaoPercentual: string;
  statusComparacao: string;
  alertasInterpretacao: string[];
  pontosParaRevisao: string[];
};

function numero(valor: number | null | undefined, casas = 2) {
  if (valor == null || !Number.isFinite(Number(valor))) return 'não disponível';
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: casas }).format(Number(valor));
}

function listaTratamentos(tratamentos: SimulationTreatment[]) {
  if (!tratamentos.length) return 'nenhum tratamento selecionado';
  if (tratamentos.length === 1) return tratamentos[0].nome;
  return `${tratamentos.slice(0, -1).map((item) => item.nome).join(', ')} e ${tratamentos.at(-1)?.nome}`;
}

function intervaloCruzaZero(summary: SimulationSummary) {
  const intervalo = summary.predictionDistributions?.therapeuticBenefit?.ci95;
  if (!intervalo) return false;
  const inferior = Number(intervalo.lower);
  const superior = Number(intervalo.upper);
  return Number.isFinite(inferior) && Number.isFinite(superior) && inferior <= 0 && superior >= 0;
}

export function buildPatientSpecificSimulationInterpretation({
  paciente,
  tratamentos,
  summary,
}: {
  paciente: Paciente;
  tratamentos: SimulationTreatment[];
  summary: SimulationSummary;
}): InterpretacaoPacienteSimulacao {
  const comparativo = summary.comparativo90d;
  const volumeInicial = summary.tumor90dValores?.[0]?.volume ?? null;
  const semTratamento = comparativo?.semTratamento90d ?? null;
  const comTratamento = comparativo?.comTratamento90d ?? null;
  const diferencaAbsoluta = comparativo?.ganhoCm3 ?? null;
  const contrastePercentual = Number(summary.beneficio);
  const tratamentosTexto = listaTratamentos(tratamentos);
  const statusComparacao = summary.therapeuticComparisonStatus || (intervaloCruzaZero(summary) ? 'Comparação inconclusiva' : 'Comparação exploratória');

  const direcao = diferencaAbsoluta == null
    ? 'não pôde ser comparada por falta de volume modelado completo'
    : diferencaAbsoluta > 0
      ? `terminou ${numero(Math.abs(diferencaAbsoluta))} cm³ abaixo do cenário sem tratamento`
      : diferencaAbsoluta < 0
        ? `terminou ${numero(Math.abs(diferencaAbsoluta))} cm³ acima do cenário sem tratamento`
        : 'terminou com o mesmo volume do cenário sem tratamento';

  const sinteseClinica = `Para ${paciente.nomeCompleto}, ${paciente.idade ? `${paciente.idade} anos, ` : ''}com ${paciente.diagnostico || 'diagnóstico não informado'}${paciente.estagio ? `, estágio ${paciente.estagio}` : ''}, o cenário com ${tratamentosTexto} ${direcao} aos 90 dias. O escore interno de toxicidade foi ${numero(summary.toxicidade, 1)}/100 e a interação foi classificada como ${summary.interacao.toLowerCase()}.`;

  const leituraComparativa = semTratamento != null && comTratamento != null
    ? `O modelo partiu de ${numero(volumeInicial)} cm³. Aos 90 dias, estimou ${numero(semTratamento)} cm³ no cenário de referência sem tratamento e ${numero(comTratamento)} cm³ no cenário com ${tratamentosTexto}. A diferença de volume (sem tratamento menos com tratamento) foi ${numero(diferencaAbsoluta)} cm³.`
    : 'O comparativo volumétrico individual não está completo. Antes de interpretar a trajetória, confirme o volume inicial e a disponibilidade dos dois cenários modelados.';

  const percentualValido = Number.isFinite(contrastePercentual);
  const explicacaoPercentual = percentualValido && volumeInicial != null && semTratamento != null && comTratamento != null
    ? `O contraste de ${numero(contrastePercentual, 1)}% foi calculado por (${numero(semTratamento)} − ${numero(comTratamento)}) ÷ ${numero(volumeInicial)} × 100. ${Math.abs(contrastePercentual) > 100
      ? 'Ele ultrapassa 100% porque a diferença entre os cenários ficou maior que o volume inicial, geralmente pelo crescimento acentuado do braço contrafactual. Isso não significa “eficácia acima de 100%”, não é taxa de resposta e não deve ser lido isoladamente.'
      : 'Esse percentual expressa apenas a separação matemática entre os dois cenários em relação ao volume inicial; não é taxa de resposta nem probabilidade de benefício.'}`
    : 'O percentual normalizado não está disponível com rastreabilidade suficiente; use os volumes absolutos e os intervalos de incerteza como referência principal.';

  const alertasInterpretacao = [
    ...(Math.abs(contrastePercentual) > 100
      ? ['Percentual acima de 100%: priorizar os volumes absolutos e revisar a plausibilidade do cenário sem tratamento.']
      : []),
    ...(intervaloCruzaZero(summary)
      ? ['O IC95% da comparação cruza zero; a direção da diferença é inconclusiva no modelo.']
      : []),
    ...(summary.parametrosEstimados?.length
      ? [`Há ${summary.parametrosEstimados.length} parâmetro(s) estimado(s), que devem ser confirmados antes de atribuir peso clínico à projeção.`]
      : []),
    ...(summary.alerta && !/nenhuma incompatibilidade/i.test(summary.alerta) ? [summary.alerta] : []),
  ];

  const volumeInicialTexto = volumeInicial != null ? `${numero(volumeInicial)} cm³` : 'o volume inicial usado pelo modelo';
  const pontosParaRevisao = [
    `Confirmar no exame de origem se ${volumeInicialTexto} corresponde à carga tumoral mensurável e à data clínica correta.`,
    'Confrontar a trajetória com RECIST 1.1, novas lesões, sintomas, ECOG e evolução temporal; o volume modelado não classifica resposta radiológica.',
    ...(summary.monitoramento?.length
      ? [`Revisar no acompanhamento: ${summary.monitoramento.slice(0, 5).join(', ')}.`]
      : ['Definir monitoramento clínico e laboratorial específico para o protocolo selecionado.']),
    ...(summary.orgaosRisco?.length
      ? [`Correlacionar o escore de toxicidade com função e sintomas de: ${summary.orgaosRisco.join(', ')}.`]
      : []),
    `Registrar se a equipe considera o resultado ${statusComparacao.toLowerCase()} compatível com o quadro real antes de qualquer decisão terapêutica.`,
  ];

  return {
    sinteseClinica,
    leituraComparativa,
    explicacaoPercentual,
    statusComparacao,
    alertasInterpretacao,
    pontosParaRevisao,
  };
}
