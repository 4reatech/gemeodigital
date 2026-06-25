import { useEffect, useMemo, useState } from 'react';
import type { Paciente } from '../../types/paciente';
import type { SimulationSummary, SimulationTreatment, TreatmentRisk } from '../../types/simulacao';
import { RiskBadge } from '../RiskBadge/RiskBadge';
import { Modal } from '../Modal/Modal';
import './SimulationResults.css';

/* Propriedades do componente ResultadosSimulacao */
type PropsResultadosSimulacao = {
  paciente: Paciente;
  appliedTreatments: SimulationTreatment[];
  summary: SimulationSummary;
  relatorioVisivel: boolean;
  onRelatorioVisivelChange: (visivel: boolean) => void;
  onExportarPDF: () => void;
  modalClinico: 'aviso' | 'revisao' | null;
  setModalClinico: (valor: 'aviso' | 'revisao' | null) => void;
  processing?: boolean;
  simulationPending?: boolean;
};

const processingMessages = [
  'Calculando equacoes diferenciais de cinetica tumoral...',
  'Executando 1.000 trajetorias Monte Carlo...',
  'Aplicando filtro de Kalman Estendido...',
  'Analisando interacoes farmacologicas...',
  'Gerando narrativa clinica com Llama...',
];

/* RÃ³tulos por nÃ­vel de risco */
const rotuloRisco: Record<TreatmentRisk, string> = {
  baixo: 'Baixo',
  medio: 'MÃ©dio',
  alto: 'Alto',
};

/* RelatÃ³rio oncolÃ³gico por perfil tumoral */
const relatorioPerfilTumoral = {
  cpnpc: {
    nome: 'CPNPC / NSCLC',
    contexto: 'Em cÃ¢ncer de pulmÃ£o nÃ£o pequenas cÃ©lulas, a simulaÃ§Ã£o prioriza o equilÃ­brio entre imunoterapia, quimioterapia, terapia alvo e biomarcadores como PD-L1, EGFR, NLR, LDH e ctDNA.',
    foco: 'Validar se a combinaÃ§Ã£o favorece controle tumoral sem elevar toxicidade pulmonar, hepÃ¡tica ou hematolÃ³gica.',
    monitoramento: ['PD-L1 e perfil molecular quando disponÃ­veis', 'NLR, LDH e PCR como tendÃªncia inflamatÃ³ria', 'Hemograma, ALT, AST e sintomas respiratÃ³rios', 'ConfirmaÃ§Ã£o iRECIST quando houver progressÃ£o radiolÃ³gica duvidosa'],
  },
  melanoma: {
    nome: 'Melanoma',
    contexto: 'Em melanoma, o relatÃ³rio diferencia estratÃ©gias de checkpoint imune e terapia alvo BRAF/MEK, considerando LDH, TMB, BRAF V600, ECOG e sinais de toxicidade imune.',
    foco: 'Comparar resposta rÃ¡pida por alvo molecular com resposta imune mais sustentada, mantendo vigilÃ¢ncia para eventos autoimunes.',
    monitoramento: ['BRAF V600 quando houver terapia alvo', 'LDH e volume tumoral como tendÃªncia de carga de doenÃ§a', 'ECOG, fadiga, pele, diarreia e enzimas hepÃ¡ticas', 'ReavaliaÃ§Ã£o de pseudoprogressÃ£o quando a clÃ­nica permanece estÃ¡vel'],
  },
  renal: {
    nome: 'Carcinoma renal',
    contexto: 'Em carcinoma renal, a simulaÃ§Ã£o avalia combinaÃ§Ãµes de imunoterapia e inibidores de tirosina quinase, com atenÃ§Ã£o especial Ã  funÃ§Ã£o renal, hipertensÃ£o, PCR e toxicidade gastrointestinal.',
    foco: 'Estimar a janela terapÃªutica entre resposta tumoral, toxicidade renal/metabÃ³lica e tolerÃ¢ncia ao protocolo.',
    monitoramento: ['Creatinina, ureia e pressÃ£o arterial', 'PCR, LDH e sintomas sistÃªmicos', 'Diarreia, fadiga, lipase e funÃ§Ã£o hepÃ¡tica', 'Ajuste de dose quando toxicidade ultrapassa o baseline individual'],
  },
  todos: {
    nome: 'Perfil oncolÃ³gico',
    contexto: 'A simulaÃ§Ã£o usa um perfil oncolÃ³gico geral quando o diagnÃ³stico nÃ£o permite classificaÃ§Ã£o automÃ¡tica.',
    foco: 'Combinar resposta esperada, risco de toxicidade e necessidade de novos exames antes da decisÃ£o.',
    monitoramento: ['NLR, LDH e PCR', 'ALT, AST, lipase e hemograma', 'Sintomas diÃ¡rios e ECOG', 'ReavaliaÃ§Ã£o de imagem quando houver divergÃªncia clÃ­nico-radiolÃ³gica'],
  },
};

/* Formata a data e hora atual em pt-BR */
function rotuloHoje() {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date());
}

/* Gera racional textual dos tratamentos aplicados por categoria */
function gerarRacionalTratamentos(tratamentos: SimulationTreatment[]) {
  const imunoterapia = tratamentos.filter((item) => item.descricao.includes('Anti-') || item.nome.includes('Nivolumabe') || item.nome.includes('Pembrolizumabe'));
  const terapiaAlvo = tratamentos.filter((item) => ['EGFR', 'BRAF', 'MEK', 'TKI', 'VEGFR'].some((token) => item.descricao.includes(token) || item.indicacao.includes(token)));
  const suporte = tratamentos.filter((item) => item.risco === 'baixo' && item.categoria !== 'Medicamento');

  return [
    imunoterapia.length ? `Imunoterapia aplicada: ${imunoterapia.map((item) => item.nome).join(', ')}. O objetivo simulado Ã© ampliar resposta imune antitumoral, com vigilÃ¢ncia para toxicidade autoimune.` : '',
    terapiaAlvo.length ? `Terapia alvo aplicada: ${terapiaAlvo.map((item) => item.nome).join(', ')}. A interpretaÃ§Ã£o depende de biomarcadores moleculares e tolerÃ¢ncia individual.` : '',
    suporte.length ? `Medidas de suporte: ${suporte.map((item) => item.nome).join(', ')}. Elas reduzem risco operacional da conduta e melhoram tolerÃ¢ncia ao ciclo.` : '',
  ].filter(Boolean);
}

/* Gera interpretaÃ§Ã£o clÃ­nica baseada no nÃ­vel de risco e tratamentos */
function gerarInterpretacaoClinical(resumo: SimulationSummary, tratamentos: SimulationTreatment[]) {
  const nomes = tratamentos.map((item) => item.nome).join(', ');
  if (resumo.risco === 'alto') {
    return `A combinaÃ§Ã£o ${nomes} produz uma simulaÃ§Ã£o com potencial de resposta, mas o risco agregado supera a zona confortÃ¡vel de seguranÃ§a. A leitura operacional Ã© de protocolo promissor porÃ©m sensÃ­vel: antes de qualquer decisÃ£o real, o caso exigiria revisÃ£o de dose, verificaÃ§Ã£o de eventos imuno-mediados, avaliaÃ§Ã£o de funÃ§Ã£o hepÃ¡tica/renal e confirmaÃ§Ã£o de que o benefÃ­cio projetado justifica a toxicidade.`;
  }
  if (resumo.risco === 'medio') {
    return `A combinaÃ§Ã£o ${nomes} fica em uma faixa intermediÃ¡ria. O modelo sugere possibilidade de benefÃ­cio clÃ­nico, mas a margem de seguranÃ§a ainda depende de biomarcadores seriados e sintomas. Esse resultado favorece conduta com monitoramento prÃ³ximo, especialmente nas primeiras horas ou no prÃ³ximo ciclo, evitando interpretar uma Ãºnica medida isolada como falha ou sucesso terapÃªutico.`;
  }
  return `A combinaÃ§Ã£o ${nomes} apresenta risco baixo no modelo simulado e pode ser interpretada como uma estratÃ©gia de boa tolerabilidade relativa. Mesmo assim, o relatÃ³rio preserva vigilÃ¢ncia para sinais de toxicidade tardia, porque imunoterapia e terapias alvo podem apresentar eventos clÃ­nicos depois da primeira resposta aparente.`;
}

/* Notas de evidÃªncia por perfil tumoral */
function obterNotasEvidencia(perfil: SimulationSummary['perfilTumoral']) {
  const notas = {
    cpnpc: [
      'Para CPNPC/NSCLC, o raciocÃ­nio combina imunoterapia, quimioterapia e terapias alvo conforme biomarcadores como PD-L1, EGFR, NLR, LDH e ctDNA.',
      'Quando houver piora radiolÃ³gica sem deterioraÃ§Ã£o proporcional dos biomarcadores, a simulaÃ§Ã£o recomenda cautela antes de classificar progressÃ£o como falha definitiva.',
      'A leitura do modelo deve considerar sintomas respiratÃ³rios, hemograma, funÃ§Ã£o hepÃ¡tica e sinais de pneumonite ou toxicidade sistÃªmica.',
    ],
    melanoma: [
      'Para melanoma, a escolha entre checkpoint imune e alvo BRAF/MEK depende da velocidade de resposta desejada, do BRAF V600 e da tolerÃ¢ncia individual.',
      'LDH, ECOG, carga tumoral e sintomas cutÃ¢neos/gastrointestinais ajudam a diferenciar resposta sustentada, toxicidade e progressÃ£o.',
      'Em contexto de imunoterapia, pseudoprogressÃ£o deve ser considerada quando a clÃ­nica permanece estÃ¡vel e o padrÃ£o de biomarcadores nÃ£o acompanha a imagem.',
    ],
    renal: [
      'Para carcinoma renal, combinaÃ§Ãµes de imunoterapia e TKI podem elevar resposta, mas exigem vigilÃ¢ncia de pressÃ£o arterial, funÃ§Ã£o renal, diarreia, lipase e fadiga.',
      'A janela terapÃªutica Ã© especialmente importante porque benefÃ­cio tumoral e toxicidade renal/metabÃ³lica podem evoluir simultaneamente.',
      'Ajuste de dose e sequenciamento sÃ£o partes centrais da simulaÃ§Ã£o quando creatinina, PCR ou sintomas ultrapassam o baseline individual.',
    ],
    todos: [
      'O perfil geral considera resposta tumoral, toxicidade sistÃªmica, tendÃªncia inflamatÃ³ria e necessidade de exames adicionais.',
      'O modelo usa biomarcadores seriados para evitar decisÃ£o baseada em pontos isolados.',
      'A simulaÃ§Ã£o deve ser lida como apoio visual e nÃ£o como decisÃ£o automÃ¡tica.',
    ],
  };
  return notas[perfil as keyof typeof notas] || notas.todos;
}

/* Texto descritivo sobre o nÃ­vel de interaÃ§Ã£o entre tratamentos */
function obterTextoInteracao(resumo: SimulationSummary, tratamentos: SimulationTreatment[]) {
  const altoRisco = tratamentos.filter((item) => item.risco === 'alto');
  if (resumo.interacao === 'Alta') {
    return `InteraÃ§Ã£o alta simulada. ${altoRisco.length ? `Itens de maior risco: ${altoRisco.map((item) => item.nome).join(', ')}.` : ''} Recomenda-se revisar dose, sequenciamento e critÃ©rio de suspensÃ£o.`;
  }
  if (resumo.interacao === 'Moderada') {
    return 'InteraÃ§Ã£o moderada simulada. O protocolo pode ser plausÃ­vel, mas exige monitoramento de laboratÃ³rio e sintomas antes do prÃ³ximo ciclo.';
  }
  return 'InteraÃ§Ã£o baixa simulada. NÃ£o foram identificadas incompatibilidades crÃ­ticas no modelo, mantendo necessidade de validaÃ§Ã£o clÃ­nica.';
}

/* Componente principal de resultados da simulaÃ§Ã£o */
export function SimulationResults({
  paciente,
  appliedTreatments,
  summary,
  relatorioVisivel,
  onRelatorioVisivelChange,
  onExportarPDF,
  modalClinico,
  setModalClinico,
  processing = false,
  simulationPending = false,
}: PropsResultadosSimulacao) {
  const temTratamentos = appliedTreatments.length > 0;
  const [processingIndex, setProcessingIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const relatorio = relatorioPerfilTumoral[summary.perfilTumoral as keyof typeof relatorioPerfilTumoral] || relatorioPerfilTumoral.todos;
  const racional = useMemo(() => gerarRacionalTratamentos(appliedTreatments), [appliedTreatments]);
  const notasEvidencia = obterNotasEvidencia(summary.perfilTumoral);
  const razaoBeneficioRisco = summary.toxicidade > 0 ? Number((summary.beneficio / summary.toxicidade).toFixed(2)) : null;
  const janelaTexto = razaoBeneficioRisco == null
    ? 'Aguardando simulacao.'
    : razaoBeneficioRisco > 1.2
      ? 'Beneficio claramente favoravel.'
      : razaoBeneficioRisco >= 0.8
        ? 'Equilibrio incerto. Monitoramento rigoroso necessario.'
        : 'Risco supera beneficio estimado. Considerar alternativa.';

  useEffect(() => {
    if (!processing) {
      setProcessingIndex(0);
      setProgress(0);
      return undefined;
    }
    setProgress(8);
    const interval = window.setInterval(() => {
      setProcessingIndex((current) => (current + 1) % processingMessages.length);
      setProgress((current) => Math.min(94, current + Math.max(4, Math.round(18 / Math.max(appliedTreatments.length, 1)))));
    }, 1200);
    return () => window.clearInterval(interval);
  }, [processing, appliedTreatments.length]);

  return (
    <aside className={`resultados-simulacao ${processing ? 'resultados-simulacao--processando' : ''}`}>
      {/* CabeÃ§alho da coluna de resultados */}
      <header className="resultados-simulacao__cabecalho">
        <span>MÃ‰TRICAS DE IMPACTO E RISCO</span>
        <strong>Resultados previstos</strong>
      </header>

      <section className="cartao-resultado cartao-resultado--beneficio-risco">
        <div className="beneficio-risco">
          <div>
            <span>Beneficio esperado</span>
            <strong>{summary.beneficio}%</strong>
            <div className="medidor-beneficio"><span style={{ width: `${summary.beneficio}%` }} /></div>
            <small>ORR ajustada ao perfil</small>
          </div>
          <div>
            <span>Risco de toxicidade</span>
            <RiskBadge risco={summary.risco} />
            <strong>{summary.toxicidade}%</strong>
            <div className="medidor-toxicidade"><span style={{ width: `${summary.toxicidade}%` }} /></div>
            <small>{rotuloRisco[summary.risco]}</small>
          </div>
        </div>
        <dl className="lista-indicadores lista-indicadores--compacta">
          <div><dt>ORR literatura</dt><dd>{summary.orrLiteratura != null ? `${summary.orrLiteratura}%` : 'pendente'}</dd></div>
          <div><dt>PFS mediano</dt><dd>{summary.pfsMedianoMeses != null ? `${summary.pfsMedianoMeses}m` : 'pendente'}</dd></div>
          <div><dt>OS referencia</dt><dd>{summary.osMedianoMeses != null ? `${summary.osMedianoMeses}m` : 'pendente'}</dd></div>
          <div><dt>Orgaos em risco</dt><dd>{summary.orgaosRisco?.length ? summary.orgaosRisco.join(', ') : 'aguardando'}</dd></div>
        </dl>
        <p>{simulationPending ? 'Tratamentos prontos, mas ainda nao executados. Beneficio e risco serao salvos apos executar a simulacao.' : temTratamentos ? summary.alerta : 'Risco dentro da zona segura antes da simulacao.'}</p>
      </section>

      {/* CartÃ£o de projeÃ§Ã£o tumoral em 90 dias */}
      <section className="cartao-resultado">
        <span className="cartao-resultado__titulo-secao">ProjeÃ§Ã£o tumoral 90d</span>
        <div className="grafico-tumor grafico-tumor--valores" aria-label="Grafico de projecao tumoral">
          {(summary.tumor90dValores || []).map((item, indice) => (
            <div key={`${item.label}-${indice}`} className={`grafico-tumor__item grafico-tumor__item--${item.color}`}>
              <span style={{ height: `${summary.tumor90d[indice] || 8}%` }} />
              <strong>{item.volume != null ? `${item.volume} cm3` : '--'}</strong>
              <small>{item.label}</small>
              <em>{item.deltaPercent == null ? '' : `${item.deltaPercent > 0 ? '+' : ''}${item.deltaPercent}%`}</em>
            </div>
          ))}
        </div>
        {summary.comparativo90d ? (
          <p>
            Sem tratamento: {summary.comparativo90d.semTratamento90d ?? '--'} cm3 ({summary.comparativo90d.variacaoSemTratamento != null ? `${summary.comparativo90d.variacaoSemTratamento > 0 ? '+' : ''}${summary.comparativo90d.variacaoSemTratamento}%` : '--'}).
            {' '}Com tratamento: {summary.comparativo90d.comTratamento90d ?? '--'} cm3 ({summary.comparativo90d.variacaoComTratamento != null ? `${summary.comparativo90d.variacaoComTratamento > 0 ? '+' : ''}${summary.comparativo90d.variacaoComTratamento}%` : '--'}).
            {' '}Ganho projetado: {summary.comparativo90d.ganhoCm3 ?? '--'} cm3 em 90 dias.
          </p>
        ) : null}
      </section>

      <section className="cartao-resultado cartao-resultado--pseudoprogressao">
        <span className="cartao-resultado__titulo-secao">Pseudoprogressao imunologica</span>
        <div className="pseudoprogressao-resumo">
          <div>
            <strong>{summary.pseudoProgressionIndex ?? '--'}</strong>
            <small>PPI / 100</small>
          </div>
          <div>
            <strong>{summary.pseudoProgressionClassification || 'Padrao indeterminado'}</strong>
            <small>Confianca {summary.pseudoProgressionConfidence || 'nao informada'}</small>
          </div>
        </div>
        <dl className="lista-indicadores lista-indicadores--compacta">
          <div><dt>Tumor viavel</dt><dd>{summary.viableTumorVolume90d != null ? `${summary.viableTumorVolume90d} cm3` : 'pendente'}</dd></div>
          <div><dt>Massa inflamatoria</dt><dd>{summary.inflammatoryVolume90d != null ? `${summary.inflammatoryVolume90d} cm3` : 'pendente'}</dd></div>
          <div><dt>Volume observado</dt><dd>{summary.observedVolume90d != null ? `${summary.observedVolume90d} cm3` : 'pendente'}</dd></div>
        </dl>
        <p>{summary.pseudoProgressionJustification || 'O modulo separa T(t), M(t) e V(t)=T(t)+M(t) quando a simulacao real estiver disponivel.'}</p>
      </section>

      {/* CartÃ£o de janela terapÃªutica â€” benefÃ­cio vs risco */}
      <section className={`cartao-resultado cartao-resultado--janela ${summary.risco === 'alto' ? 'esta-alerta' : ''}`}>
        <span className="cartao-resultado__titulo-secao">Janela terapÃªutica</span>
        <div className="linha-janela">
          <span>BenefÃ­cio</span>
          <strong>vs</strong>
          <span>Risco</span>
        </div>
        <div className="barras-janela">
          <span style={{ width: `${summary.beneficio}%` }} />
          <span style={{ width: `${summary.toxicidade}%` }} />
        </div>
        <p>{temTratamentos ? `Razao ${razaoBeneficioRisco ?? '--'} - ${janelaTexto}` : 'Aguardando simulacao.'}</p>
      </section>

      {/* CartÃ£o de indicadores numÃ©ricos */}
      <section className="cartao-resultado">
        <span className="cartao-resultado__titulo-secao">Indicadores</span>
        <dl className="lista-indicadores">
          <div><dt>InteraÃ§Ã£o</dt><dd>{summary.interacao}</dd></div>
          <div><dt>Tempo de efeito</dt><dd>{summary.tempoEfeito}</dd></div>
          <div><dt>Itens aplicados</dt><dd>{appliedTreatments.length}</dd></div>
          <div><dt>Reducao projetada 90d</dt><dd>{summary.chanceResposta}%</dd></div>
          <div><dt>Monitorar</dt><dd>{summary.monitoramento?.length ? summary.monitoramento.join(', ') : 'Aguardando protocolo'}</dd></div>
        </dl>
      </section>

      {/* BotÃµes clÃ­nicos */}
      <section className="cartao-resultado">
        <span className="cartao-resultado__titulo-secao">Narrativa clinica</span>
        <p>{summary.previsao}</p>
        {summary.confiancaModelo ? <small>Confianca do modelo: {summary.confiancaModelo}</small> : null}
        {summary.parametrosEstimados?.length ? (
          <p>Parametros ainda estimados: {summary.parametrosEstimados.slice(0, 5).join(', ')}</p>
        ) : null}
      </section>

      {processing ? (
        <div className="resultados-simulacao__overlay" role="status" aria-live="polite">
          <div className="resultados-simulacao__spinner" />
          <strong>{processingMessages[processingIndex]}</strong>
          <div className="resultados-simulacao__progresso"><span style={{ width: `${progress}%` }} /></div>
          <small>{progress}% estimado</small>
        </div>
      ) : null}

      <div className="botoes-clinicos" style={{ marginTop: '8px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
        <button
          className={`ensaio-contexto__btn-clinico${modalClinico === 'aviso' ? ' ensaio-contexto__btn-clinico--ativo' : ''}`}
          onClick={() => setModalClinico(modalClinico === 'aviso' ? null : 'aviso')}
        >
          âš  Aviso clÃ­nico
        </button>
        <button
          className={`ensaio-contexto__btn-clinico${modalClinico === 'revisao' ? ' ensaio-contexto__btn-clinico--ativo' : ''}`}
          onClick={() => setModalClinico(modalClinico === 'revisao' ? null : 'revisao')}
        >
          ðŸ“‹ RevisÃ£o clÃ­nica
        </button>
      </div>

      {/* Modal de relatÃ³rio detalhado */}
      <Modal
        title={`Ensaio In Silico - ${relatorio.nome}`}
        description={`Gerado em ${rotuloHoje()} para apoiar a anÃ¡lise visual da simulaÃ§Ã£o terapÃªutica no Onconexo.`}
        open={relatorioVisivel && temTratamentos}
        onClose={() => onRelatorioVisivelChange(false)}
        footer={
          <button
            className="resultados-simulacao__botao-pdf"
            type="button"
            onClick={onExportarPDF}
            style={{ marginTop: 0 }}
          >
            Exportar PDF
          </button>
        }
      >
        <section className="relatorio-simulacao" id="simulation-print-report">
          {/* PÃ¡gina 1: Resumo do caso */}
          <article className="relatorio-simulacao__pagina">
            <header className="relatorio-simulacao__capa">
              <span>RelatÃ³rio clÃ­nico simulado</span>
              <h2>Ensaio In Silico - {relatorio.nome}</h2>
              <p>Gerado em {rotuloHoje()} para apoiar a anÃ¡lise visual da simulaÃ§Ã£o terapÃªutica no Onconexo.</p>
            </header>

            <div className="relatorio-simulacao__paciente">
              <h3>1. IdentificaÃ§Ã£o do caso simulado</h3>
              <dl>
                <div><dt>Paciente</dt><dd>{paciente.nomeCompleto}</dd></div>
                <div><dt>ID</dt><dd>#{paciente.id}</dd></div>
                <div><dt>DiagnÃ³stico</dt><dd>{paciente.diagnostico}</dd></div>
                <div><dt>EstÃ¡gio</dt><dd>{paciente.estagio}</dd></div>
                <div><dt>Protocolo atual</dt><dd>{paciente.protocolo}</dd></div>
                <div><dt>Score de risco</dt><dd>{paciente.scoreRisco}</dd></div>
              </dl>
            </div>

            <div className="relatorio-simulacao__bloco">
              <h3>2. Contexto oncolÃ³gico considerado</h3>
              <p>{relatorio.contexto}</p>
              <p>{relatorio.foco}</p>
              <p>
                A simulaÃ§Ã£o integra sinais clÃ­nicos, biomarcadores e o histÃ³rico recente para estimar uma resposta individualizada.
                O objetivo nÃ£o Ã© substituir o protocolo institucional, mas organizar hipÃ³teses de benefÃ­cio, toxicidade e necessidade de confirmaÃ§Ã£o.
              </p>
            </div>

            <div className="relatorio-simulacao__grade">
              <div><strong>{summary.chanceResposta}%</strong><span>Resposta clÃ­nica estimada</span></div>
              <div><strong>{summary.toxicidade}%</strong><span>Toxicidade estimada</span></div>
              <div><strong>{summary.interacao}</strong><span>Risco de interaÃ§Ã£o</span></div>
            </div>

            <footer>PÃ¡gina 1/3 - Resumo do caso e contexto clÃ­nico</footer>
          </article>

          {/* PÃ¡gina 2: AnÃ¡lise terapÃªutica */}
          <article className="relatorio-simulacao__pagina">
            <header>
              <span>AnÃ¡lise terapÃªutica</span>
              <h2>Tratamentos aplicados e racional biolÃ³gico</h2>
            </header>

            <div className="relatorio-simulacao__bloco">
              <h3>3. Itens aplicados ao Onconexo</h3>
              <table className="relatorio-simulacao__tabela">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Categoria</th>
                    <th>Risco</th>
                    <th>Biomarcadores</th>
                  </tr>
                </thead>
                <tbody>
                  {appliedTreatments.map((item) => (
                    <tr key={item.id}>
                      <td>{item.nome}</td>
                      <td>{item.categoria}</td>
                      <td>{rotuloRisco[item.risco]}</td>
                      <td>{item.biomarcadores.join(', ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="relatorio-simulacao__bloco">
              <h3>4. Racional dos tratamentos</h3>
              {racional.length ? racional.map((item) => <p key={item}>{item}</p>) : <p>A combinaÃ§Ã£o atual usa intervenÃ§Ãµes gerais de suporte e avaliaÃ§Ã£o.</p>}
              {appliedTreatments.map((item) => (
                <p key={`detalhe-${item.id}`}>
                  <strong>{item.nome}:</strong> {item.personalizacao} Tempo de efeito estimado: {item.tempoEfeito}. IndicaÃ§Ã£o simulada: {item.indicacao}.
                </p>
              ))}
            </div>

            <div className="relatorio-simulacao__bloco">
              <h3>5. InterpretaÃ§Ã£o mecanÃ­stica</h3>
              <p>{gerarInterpretacaoClinical(summary, appliedTreatments)}</p>
              <p>
                A curva de 90 dias sugere uma tendÃªncia relativa de carga tumoral, nÃ£o uma prediÃ§Ã£o absoluta. AlteraÃ§Ãµes em sintomas,
                novos exames ou variaÃ§Ã£o laboratorial devem recalibrar o Onconexo antes de consolidar uma decisÃ£o.
              </p>
            </div>

            <footer>PÃ¡gina 2/3 - Racional terapÃªutico e mecanismos esperados</footer>
          </article>

          {/* PÃ¡gina 3: SeguranÃ§a e conduta */}
          <article className="relatorio-simulacao__pagina">
            <header>
              <span>SeguranÃ§a e conduta simulada</span>
              <h2>Riscos, acompanhamento e recomendaÃ§Ã£o</h2>
            </header>

            <div className="relatorio-simulacao__bloco">
              <h3>6. InteraÃ§Ãµes, toxicidade e seguranÃ§a</h3>
              <p>{obterTextoInteracao(summary, appliedTreatments)}</p>
              <p>{summary.alerta}</p>
              <p>
                O risco de toxicidade foi estimado em {summary.toxicidade}%, com interaÃ§Ã£o {summary.interacao.toLowerCase()}.
                Esse valor combina risco basal do paciente, nÃºmero de tratamentos aplicados, terapias de maior risco e possÃ­vel sobreposiÃ§Ã£o imunolÃ³gica.
              </p>
            </div>

            <div className="relatorio-simulacao__bloco">
              <h3>7. Biomarcadores e monitoramento sugerido</h3>
              <ul>
                {relatorio.monitoramento.map((item) => <li key={item}>{item}</li>)}
                {notasEvidencia.map((item) => <li key={item}>{item}</li>)}
              </ul>
            </div>

            <div className="relatorio-simulacao__bloco">
              <h3>8. RecomendaÃ§Ã£o simulada</h3>
              <p>{summary.recomendacao}</p>
              <p>
                Se houver divergÃªncia entre imagem e estabilidade clÃ­nica, o relatÃ³rio recomenda considerar reavaliaÃ§Ã£o seriada
                e confirmaÃ§Ã£o de progressÃ£o antes de suspender uma terapia potencialmente eficaz, especialmente em contexto de imunoterapia.
              </p>
            </div>

            <div className="relatorio-simulacao__bloco">
              <h3>9. Limites do modelo</h3>
              <p className="relatorio-simulacao__aviso">
                Este relatÃ³rio Ã© uma simulaÃ§Ã£o de interface para apoio visual. NÃ£o substitui julgamento mÃ©dico, revisÃ£o por equipe assistencial,
                protocolos institucionais, bula, diretrizes locais ou avaliaÃ§Ã£o individual completa. A exportaÃ§Ã£o em PDF serve para anÃ¡lise e discussÃ£o do caso.
              </p>
            </div>

            <footer>
              PÃ¡gina 3/3 - Base conceitual: NCI PDQ para CPNPC, melanoma e carcinoma renal; critÃ©rio iRECIST para progressÃ£o nÃ£o confirmada em imunoterapia.
            </footer>
          </article>
        </section>
      </Modal>
    </aside>
  );
}


