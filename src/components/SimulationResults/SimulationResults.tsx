import { useEffect, useMemo, useState } from 'react';
import type { Paciente } from '../../types/paciente';
import type { SimulationDistribution, SimulationSummary, SimulationTreatment, TreatmentRisk } from '../../types/simulacao';
import { buildPatientSpecificSimulationInterpretation } from '../../utils/simulationClinicalReport';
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
  onExportarPDF: () => void | Promise<void>;
  modalClinico: 'aviso' | 'revisao' | null;
  setModalClinico: (valor: 'aviso' | 'revisao' | null) => void;
  processing?: boolean;
  simulationPending?: boolean;
  hasSimulationResult?: boolean;
  preSimulation?: {
    dataQuality: number | null;
    modelCompleteness: number | null;
    biomarkers: string[];
    estimatedParameters: string[];
    limitations: string[];
  };
};

const processingMessages = [
  'Calculando equacoes diferenciais de cinetica tumoral...',
  'Executando 1.000 trajetorias Monte Carlo...',
  'Aplicando filtro de Kalman Estendido...',
  'Analisando interacoes farmacologicas...',
  'Gerando narrativa clínica assistida por IA...',
];

/* Rótulos por nível de risco */
const rotuloRisco: Record<TreatmentRisk, string> = {
  baixo: 'Baixo',
  medio: 'Médio',
  alto: 'Alto',
};

/* Relatório oncológico por perfil tumoral */
const relatorioPerfilTumoral = {
  cpnpc: {
    nome: 'CPNPC / NSCLC',
    contexto: 'Em câncer de pulmão não pequenas células, a simulação prioriza o equilíbrio entre imunoterapia, quimioterapia, terapia alvo e biomarcadores como PD-L1, EGFR, NLR, LDH e ctDNA.',
    foco: 'Validar se a combinação favorece controle tumoral sem elevar toxicidade pulmonar, hepática ou hematológica.',
    monitoramento: ['PD-L1 e perfil molecular quando disponíveis', 'NLR, LDH e PCR como tendência inflamatória', 'Hemograma, ALT, AST e sintomas respiratórios', 'Confirmação iRECIST quando houver progressão radiológica duvidosa'],
  },
  melanoma: {
    nome: 'Melanoma',
    contexto: 'Em melanoma, o relatório diferencia estratégias de checkpoint imune e terapia alvo BRAF/MEK, considerando LDH, TMB, BRAF V600, ECOG e sinais de toxicidade imune.',
    foco: 'Comparar resposta rápida por alvo molecular com resposta imune mais sustentada, mantendo vigilância para eventos autoimunes.',
    monitoramento: ['BRAF V600 quando houver terapia alvo', 'LDH e volume tumoral como tendência de carga de doença', 'ECOG, fadiga, pele, diarreia e enzimas hepáticas', 'Reavaliação de pseudoprogressão quando a clínica permanece estável'],
  },
  renal: {
    nome: 'Carcinoma renal',
    contexto: 'Em carcinoma renal, a simulação avalia combinações de imunoterapia e inibidores de tirosina quinase, com atenção especial à função renal, hipertensão, PCR e toxicidade gastrointestinal.',
    foco: 'Estimar a janela terapêutica entre resposta tumoral, toxicidade renal/metabólica e tolerância ao protocolo.',
    monitoramento: ['Creatinina, ureia e pressão arterial', 'PCR, LDH e sintomas sistêmicos', 'Diarreia, fadiga, lipase e função hepática', 'Ajuste de dose quando toxicidade ultrapassa o baseline individual'],
  },
  todos: {
    nome: 'Perfil oncológico',
    contexto: 'A simulação usa um perfil oncológico geral quando o diagnóstico não permite classificação automática.',
    foco: 'Combinar resposta esperada, risco de toxicidade e necessidade de novos exames antes da decisão.',
    monitoramento: ['NLR, LDH e PCR', 'ALT, AST, lipase e hemograma', 'Sintomas diários e ECOG', 'Reavaliação de imagem quando houver divergência clínico-radiológica'],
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
    imunoterapia.length ? `Imunoterapia aplicada: ${imunoterapia.map((item) => item.nome).join(', ')}. O objetivo simulado é ampliar resposta imune antitumoral, com vigilância para toxicidade autoimune.` : '',
    terapiaAlvo.length ? `Terapia alvo aplicada: ${terapiaAlvo.map((item) => item.nome).join(', ')}. A interpretação depende de biomarcadores moleculares e tolerância individual.` : '',
    suporte.length ? `Medidas de suporte: ${suporte.map((item) => item.nome).join(', ')}. Elas reduzem risco operacional da conduta e melhoram tolerância ao ciclo.` : '',
  ].filter(Boolean);
}

/* Notas de evidência por perfil tumoral */
function obterNotasEvidencia(perfil: SimulationSummary['perfilTumoral']) {
  const notas = {
    cpnpc: [
      'Para CPNPC/NSCLC, o raciocínio combina imunoterapia, quimioterapia e terapias alvo conforme biomarcadores como PD-L1, EGFR, NLR, LDH e ctDNA.',
      'Quando houver piora radiológica sem deterioração proporcional dos biomarcadores, a simulação sinaliza cautela antes de classificar progressão como falha definitiva.',
      'A leitura do modelo deve considerar sintomas respiratórios, hemograma, função hepática e sinais de pneumonite ou toxicidade sistêmica.',
    ],
    melanoma: [
      'Para melanoma, a escolha entre checkpoint imune e alvo BRAF/MEK depende da velocidade de resposta desejada, do BRAF V600 e da tolerância individual.',
      'LDH, ECOG, carga tumoral e sintomas cutâneos/gastrointestinais ajudam a diferenciar resposta sustentada, toxicidade e progressão.',
      'Em contexto de imunoterapia, pseudoprogressão deve ser considerada quando a clínica permanece estável e o padrão de biomarcadores não acompanha a imagem.',
    ],
    renal: [
      'Para carcinoma renal, combinações de imunoterapia e TKI podem elevar resposta, mas exigem vigilância de pressão arterial, função renal, diarreia, lipase e fadiga.',
      'A diferença volumétrica modelada e a toxicidade renal/metabólica podem evoluir simultaneamente, mas não formam uma relação de eficácia-risco validada.',
      'Ajuste de dose e sequenciamento são partes centrais da simulação quando creatinina, PCR ou sintomas ultrapassam o baseline individual.',
    ],
    todos: [
      'O perfil geral considera resposta tumoral, toxicidade sistêmica, tendência inflamatória e necessidade de exames adicionais.',
      'O modelo usa biomarcadores seriados para evitar decisão baseada em pontos isolados.',
      'A simulação deve ser lida como apoio visual e não como decisão automática.',
    ],
  };
  return notas[perfil as keyof typeof notas] || notas.todos;
}

function DistributionDetails({ label, value }: { label: string; value?: SimulationDistribution | null }) {
  if (!value || value.expected == null) return <div><dt>{label}</dt><dd>Não disponível</dd></div>;
  const unit = value.unit === 'cm3' ? 'cm³' : value.unit;
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        Esperado {value.expected} {unit} | IC95% {value.ci95.lower ?? 'ND'}–{value.ci95.upper ?? 'ND'} {unit}
        <small>P10 {value.percentiles.p10 ?? 'ND'} · P50 {value.percentiles.p50 ?? 'ND'} · P90 {value.percentiles.p90 ?? 'ND'}</small>
      </dd>
    </div>
  );
}

/* Componente principal de resultados da simulação */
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
  hasSimulationResult = false,
  preSimulation,
}: PropsResultadosSimulacao) {
  const temTratamentos = appliedTreatments.length > 0;
  const [processingIndex, setProcessingIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const relatorio = relatorioPerfilTumoral[summary.perfilTumoral as keyof typeof relatorioPerfilTumoral] || relatorioPerfilTumoral.todos;
  const racional = useMemo(() => gerarRacionalTratamentos(appliedTreatments), [appliedTreatments]);
  const leituraPaciente = useMemo(
    () => buildPatientSpecificSimulationInterpretation({ paciente, tratamentos: appliedTreatments, summary }),
    [appliedTreatments, paciente, summary],
  );
  const notasEvidencia = obterNotasEvidencia(summary.perfilTumoral);
  const janelaTexto = summary.therapeuticWindow || 'Não disponível';

  useEffect(() => {
    const resetTimer = window.setTimeout(() => {
      setProcessingIndex(0);
      setProgress(processing ? 8 : 0);
    }, 0);
    if (!processing) {
      return () => window.clearTimeout(resetTimer);
    }
    const interval = window.setInterval(() => {
      setProcessingIndex((current) => (current + 1) % processingMessages.length);
      setProgress((current) => Math.min(94, current + Math.max(4, Math.round(18 / Math.max(appliedTreatments.length, 1)))));
    }, 1200);
    return () => {
      window.clearTimeout(resetTimer);
      window.clearInterval(interval);
    };
  }, [processing, appliedTreatments.length]);

  if (!hasSimulationResult) {
    return (
      <aside className={`resultados-simulacao ${processing ? 'resultados-simulacao--processando' : ''}`}>
        <header className="resultados-simulacao__cabecalho">
          <span>PREPARAÇÃO DO GÊMEO DIGITAL</span>
          <strong>{processing ? 'Simulação em processamento' : 'Dados disponíveis antes da simulação'}</strong>
        </header>
        <section className="cartao-resultado">
          <span className="cartao-resultado__titulo-secao">Qualidade e completude</span>
          <dl className="lista-indicadores lista-indicadores--compacta">
            <div><dt>Qualidade dos dados</dt><dd>{preSimulation?.dataQuality != null ? `${preSimulation.dataQuality}%` : 'Não disponível'}</dd></div>
            <div><dt>Completude do modelo</dt><dd>{preSimulation?.modelCompleteness != null ? `${preSimulation.modelCompleteness}%` : 'Não disponível'}</dd></div>
            <div><dt>Tratamentos elegíveis selecionados</dt><dd>{appliedTreatments.length || 'Nenhum'}</dd></div>
          </dl>
        </section>
        <section className="cartao-resultado">
          <span className="cartao-resultado__titulo-secao">Biomarcadores identificados</span>
          <p>{preSimulation?.biomarkers.length ? preSimulation.biomarkers.join(', ') : 'Nenhum biomarcador confirmado.'}</p>
        </section>
        <section className="cartao-resultado">
          <span className="cartao-resultado__titulo-secao">Parâmetros e limitações</span>
          <p>{preSimulation?.estimatedParameters.length ? `Estimados: ${preSimulation.estimatedParameters.join(', ')}.` : 'Principais parâmetros individualizados.'}</p>
          <p>{preSimulation?.limitations.length ? `Dados ausentes: ${preSimulation.limitations.join(', ')}.` : 'Nenhuma limitação adicional registrada.'}</p>
        </section>
        <section className="cartao-resultado">
          <p>Diferença volumétrica, escore de toxicidade, trajetória tumoral e pseudoprogressão serão apresentados somente após a execução auditada do Monte Carlo.</p>
        </section>
        {processing ? (
          <div className="resultados-simulacao__overlay" role="status" aria-live="polite">
            <div className="resultados-simulacao__spinner" />
            <strong>{processingMessages[processingIndex]}</strong>
            <div className="resultados-simulacao__progresso"><span style={{ width: `${progress}%` }} /></div>
            <small>{progress}% estimado</small>
          </div>
        ) : null}
      </aside>
    );
  }

  return (
    <aside className={`resultados-simulacao ${processing ? 'resultados-simulacao--processando' : ''}`}>
      {/* Cabeçalho da coluna de resultados */}
      <header className="resultados-simulacao__cabecalho">
        <span>MÉTRICAS MODELADAS E RISCO</span>
        <strong>Resultado da simulação</strong>
      </header>

      <section className="cartao-resultado cartao-resultado--beneficio-risco">
        <div className="beneficio-risco">
          <div>
            <span>Diferença volumétrica modelada</span>
            <strong>{summary.beneficio}%</strong>
            <div className="medidor-beneficio"><span style={{ width: `${Math.min(100, Math.max(0, summary.beneficio))}%` }} /></div>
            <small>Contraste em 90 dias vs. cenário de referência; não é eficácia, ORR, PFS ou OS</small>
          </div>
          <div>
            <span>Escore interno de toxicidade</span>
            <RiskBadge risco={summary.risco} />
            <strong>{summary.toxicidade}/100</strong>
            <div className="medidor-toxicidade"><span style={{ width: `${summary.toxicidade}%` }} /></div>
            <small>{rotuloRisco[summary.risco]} no escore do modelo; não é probabilidade</small>
          </div>
        </div>
        <dl className="lista-indicadores lista-indicadores--compacta">
          <div><dt>ORR literatura</dt><dd>{summary.orrLiteratura != null ? `${summary.orrLiteratura}%` : 'pendente'}</dd></div>
          <div><dt>PFS mediano</dt><dd>{summary.pfsMedianoMeses != null ? `${summary.pfsMedianoMeses}m` : 'pendente'}</dd></div>
          <div><dt>OS referência</dt><dd>{summary.osMedianoMeses != null ? `${summary.osMedianoMeses}m` : 'pendente'}</dd></div>
          <div><dt>Órgãos em risco</dt><dd>{summary.orgaosRisco?.length ? summary.orgaosRisco.join(', ') : 'aguardando'}</dd></div>
        </dl>
        {summary.literatureEvidenceNote ? <p>{summary.literatureEvidenceNote}</p> : null}
        {summary.therapeuticComparisonStatus ? <p><strong>Comparação modelada:</strong> {summary.therapeuticComparisonStatus}.</p> : null}
        <p>{simulationPending ? 'Tratamentos prontos, mas ainda não executados. Resultados serão salvos após executar a simulação.' : temTratamentos ? summary.alerta : 'Nenhum tratamento selecionado para simulação.'}</p>
      </section>

      <section className="cartao-resultado">
        <span className="cartao-resultado__titulo-secao">Distribuições de incerteza</span>
        <dl className="lista-indicadores lista-indicadores--compacta">
          <DistributionDetails label="Diferença volumétrica modelada vs. referência" value={summary.predictionDistributions?.therapeuticBenefit} />
          <DistributionDetails label="Escore interno de toxicidade" value={summary.predictionDistributions?.toxicity} />
          <DistributionDetails label="Tumor viável modelado" value={summary.predictionDistributions?.viableTumor} />
          <DistributionDetails label="Massa inflamatória modelada" value={summary.predictionDistributions?.inflammatoryMass} />
          <DistributionDetails label="Volume observado modelado" value={summary.predictionDistributions?.observedVolume} />
          <DistributionDetails label="PPI" value={summary.predictionDistributions?.ppi} />
        </dl>
      </section>

      {/* Cartão de projeção tumoral em 90 dias */}
      <section className="cartao-resultado">
        <span className="cartao-resultado__titulo-secao">Projeção tumoral 90d</span>
        <div className="grafico-tumor grafico-tumor--valores" aria-label="Gráfico de projeção tumoral">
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
            {' '}Diferença de volume modelada (sem tratamento menos com tratamento): {summary.comparativo90d.ganhoCm3 ?? '--'} cm3 em 90 dias.
          </p>
        ) : null}
      </section>

      <section className="cartao-resultado cartao-resultado--pseudoprogressao">
        <span className="cartao-resultado__titulo-secao">Avaliação exploratória de pseudoprogressão</span>
        <div className="pseudoprogressao-resumo">
          <div>
            <strong>{summary.pseudoProgressionApplicable ? (summary.pseudoProgressionIndex ?? '--') : 'N/A'}</strong>
            <small>{summary.pseudoProgressionApplicable ? 'PPI / 100' : 'Sem imunoterapia ativa'}</small>
          </div>
          <div>
            <strong>{summary.pseudoProgressionClassification || 'Padrão indeterminado'}</strong>
            <small>{summary.pseudoProgressionApplicable ? `Confiança ${summary.pseudoProgressionConfidence || 'não informada'}` : 'PPI não calculado'}</small>
          </div>
        </div>
        <dl className="lista-indicadores lista-indicadores--compacta">
          <div><dt>Tumor viável modelado</dt><dd>{summary.viableTumorVolume90d != null ? `${summary.viableTumorVolume90d} cm3` : 'pendente'}</dd></div>
          <div><dt>Massa inflamatória modelada</dt><dd>{summary.inflammatoryVolume90d != null ? `${summary.inflammatoryVolume90d} cm3` : 'pendente'}</dd></div>
          <div><dt>Volume observado modelado</dt><dd>{summary.observedVolume90d != null ? `${summary.observedVolume90d} cm3` : 'pendente'}</dd></div>
        </dl>
        <p>{summary.pseudoProgressionJustification || 'O modulo separa T(t), M(t) e V(t)=T(t)+M(t) quando a simulação real estiver disponível.'}</p>
      </section>

      {/* Cartão de comparação volumétrica versus risco */}
      <section className={`cartao-resultado cartao-resultado--janela ${summary.risco === 'alto' ? 'esta-alerta' : ''}`}>
        <span className="cartao-resultado__titulo-secao">Comparação exploratória</span>
        <div className="linha-janela">
          <span>Diferença volumétrica</span>
          <strong>vs</strong>
          <span>Escore de toxicidade</span>
        </div>
        <div className="barras-janela">
          <span style={{ width: `${Math.min(100, Math.max(0, summary.beneficio))}%` }} />
          <span style={{ width: `${summary.toxicidade}%` }} />
        </div>
        <p>{temTratamentos ? janelaTexto : 'Aguardando simulação.'}</p>
      </section>

      {/* Cartão de indicadores numéricos */}
      <section className="cartao-resultado">
        <span className="cartao-resultado__titulo-secao">Indicadores</span>
        <dl className="lista-indicadores">
          <div><dt>Interação</dt><dd>{summary.interacao}</dd></div>
          <div><dt>Tempo de efeito</dt><dd>{summary.tempoEfeito}</dd></div>
          <div><dt>Itens aplicados</dt><dd>{appliedTreatments.length}</dd></div>
          <div><dt>Variação volumétrica tratada em 90d</dt><dd>{summary.chanceResposta}%</dd></div>
          <div><dt>Monitorar</dt><dd>{summary.monitoramento?.length ? summary.monitoramento.join(', ') : 'Aguardando protocolo'}</dd></div>
        </dl>
      </section>

      <section className="cartao-resultado">
        <span className="cartao-resultado__titulo-secao">Confiança e sensibilidade</span>
        <dl className="lista-indicadores lista-indicadores--compacta">
          {(summary.confidenceBreakdown || []).slice(0, 5).map((item) => (
            <div key={item.label}><dt>{item.label}</dt><dd>{item.score != null ? `${item.score}%` : 'aguardando'}</dd></div>
          ))}
        </dl>
        <div className="sensibilidade-parametros">
          {(summary.sensitivityAnalysis || []).slice(0, 5).map((item) => (
            <div key={item.parameter}>
              <span>{item.parameter}</span>
              <strong>{item.influencePercent}%</strong>
              <em style={{ width: `${Math.min(100, Math.max(4, item.influencePercent))}%` }} />
            </div>
          ))}
          {summary.sensitivityAnalysis?.length ? null : <p>Aguardando sensibilidade após Monte Carlo.</p>}
        </div>
        {summary.uncertaintySources?.length ? (
          <p>Incerteza propagada: {summary.uncertaintySources.slice(0, 5).join(', ')}.</p>
        ) : null}
      </section>

      {/* Botões clínicos */}
      <section className="cartao-resultado">
        <span className="cartao-resultado__titulo-secao">Interpretação numérica auditada</span>
        <p>{summary.previsao}</p>
        {summary.confiancaModelo ? <small>Confiança de dados/modelo: {summary.confiancaModelo}. {summary.confidenceInterpretation}</small> : null}
        {summary.parametrosEstimados?.length ? (
          <p>Parâmetros ainda estimados: {summary.parametrosEstimados.slice(0, 5).join(', ')}</p>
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
          ⚠ Aviso clínico
        </button>
        <button
          className={`ensaio-contexto__btn-clinico${modalClinico === 'revisao' ? ' ensaio-contexto__btn-clinico--ativo' : ''}`}
          onClick={() => setModalClinico(modalClinico === 'revisao' ? null : 'revisao')}
        >
          📋 Revisão clínica
        </button>
      </div>

      {/* Modal de relatório detalhado */}
      <Modal
        title={`Ensaio In Silico - ${relatorio.nome}`}
        description={`Gerado em ${rotuloHoje()} para apoiar a análise visual da simulação terapêutica no Gêmeo Digital.`}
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
          {/* Página 1: Resumo do caso */}
          <article className="relatorio-simulacao__pagina">
            <header className="relatorio-simulacao__capa">
              <span>Relatório clínico simulado</span>
              <h2>Ensaio In Silico - {relatorio.nome}</h2>
              <p>Gerado em {rotuloHoje()} para apoiar a análise visual da simulação terapêutica no Gêmeo Digital.</p>
            </header>

            <div className="relatorio-simulacao__paciente">
              <h3>1. Identificação do caso simulado</h3>
              <dl>
                <div><dt>Paciente</dt><dd>{paciente.nomeCompleto}</dd></div>
                <div><dt>ID</dt><dd>#{paciente.id}</dd></div>
                <div><dt>Diagnóstico</dt><dd>{paciente.diagnostico}</dd></div>
                <div><dt>Estágio</dt><dd>{paciente.estagio}</dd></div>
                <div><dt>Protocolo atual</dt><dd>{paciente.protocolo}</dd></div>
                <div><dt>Escore interno de alerta (não validado)</dt><dd>{paciente.scoreRisco}</dd></div>
              </dl>
            </div>

            <div className="relatorio-simulacao__bloco">
              <h3>2. Leitura clínica específica deste paciente</h3>
              <p><strong>{leituraPaciente.sinteseClinica}</strong></p>
              <p>{leituraPaciente.leituraComparativa}</p>
              <p className="relatorio-simulacao__explicacao-percentual"><strong>Como interpretar o percentual:</strong> {leituraPaciente.explicacaoPercentual}</p>
              {leituraPaciente.alertasInterpretacao.length ? (
                <ul>{leituraPaciente.alertasInterpretacao.map((item) => <li key={item}>{item}</li>)}</ul>
              ) : null}
            </div>

            <div className="relatorio-simulacao__grade">
              <div><strong>{summary.comparativo90d?.ganhoCm3 ?? '--'} cm³</strong><span>Diferença de volume (sem − com) em 90 dias</span><small>Contraste normalizado: {summary.beneficio}%</small></div>
              <div><strong>{summary.toxicidade}/100</strong><span>Escore interno de toxicidade</span></div>
              <div><strong>{summary.interacao}</strong><span>Classificação interna de interação</span></div>
            </div>

            <footer>Página 1/3 - Resumo do caso e contexto clínico</footer>
          </article>

          {/* Página 2: Análise terapêutica */}
          <article className="relatorio-simulacao__pagina">
            <header>
              <span>Análise terapêutica</span>
              <h2>Tratamentos aplicados e racional biológico</h2>
            </header>

            <div className="relatorio-simulacao__bloco">
              <h3>3. Itens aplicados ao Gêmeo Digital</h3>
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
              {racional.length ? racional.map((item) => <p key={item}>{item}</p>) : <p>A combinação atual usa intervenções gerais de suporte e avaliação.</p>}
              {appliedTreatments.map((item) => (
                <p key={`detalhe-${item.id}`}>
                  <strong>{item.nome}:</strong> {item.personalizacao} Tempo de efeito estimado: {item.tempoEfeito}. Indicação simulada: {item.indicacao}.
                </p>
              ))}
            </div>

            <div className="relatorio-simulacao__bloco">
              <h3>5. Interpretação mecanística</h3>
              <p>{leituraPaciente.leituraComparativa}</p>
              <p>{leituraPaciente.explicacaoPercentual}</p>
              <p>{summary.volumeMethodology || 'A curva de 90 dias é uma trajetória matemática, não uma classificação RECIST 1.1.'}</p>
            </div>

            <footer>Página 2/3 - Racional terapêutico e mecanismos esperados</footer>
          </article>

          {/* Página 3: Segurança e conduta */}
          <article className="relatorio-simulacao__pagina">
            <header>
              <span>Segurança e conduta simulada</span>
              <h2>Riscos, acompanhamento e pontos de revisão</h2>
            </header>

            <div className="relatorio-simulacao__bloco">
              <h3>6. Interações, toxicidade e segurança</h3>
              <p>{summary.alerta}</p>
              <p>
                Escore interno de toxicidade: {summary.toxicidade}/100; classificação interna de interação: {summary.interacao.toLowerCase()}.
                {summary.toxicityScoreDefinition ? ` ${summary.toxicityScoreDefinition}` : ''}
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
              <h3>8. Pontos para revisão clínica</h3>
              <ul>
                {leituraPaciente.pontosParaRevisao.map((item) => <li key={item}>{item}</li>)}
              </ul>
              <p>
                A trajetória volumétrica não substitui RECIST 1.1. Em imunoterapia, iRECIST prevê confirmação de progressão não confirmada
                em nova avaliação, usualmente em 4-8 semanas quando há estabilidade clínica; o sistema não confirma iCPD nem define continuidade terapêutica.
              </p>
            </div>

            <div className="relatorio-simulacao__bloco">
              <h3>9. Limites do modelo</h3>
              <p className="relatorio-simulacao__aviso">
                Este relatório é uma simulação computacional exploratória. Não foi validado para predizer eficácia clínica individual, diagnosticar resposta/progressão
                ou prescrever tratamento. O escore de toxicidade não é probabilidade nem graduação CTCAE. A equipe assistencial deve revisar os dados de entrada e a imagem.
              </p>
            </div>

            <div className="relatorio-simulacao__assinatura">
              <h3>10. Validação e assinatura presencial</h3>
              <div className="relatorio-simulacao__linha-assinatura" />
              <span>Assinatura e carimbo do médico responsável</span>
              <div className="relatorio-simulacao__campos-assinatura">
                <div>Local</div>
                <div>Data</div>
              </div>
            </div>

            <footer>
              Página 3/3 - Base conceitual: modelo matemático versionado; interpretação radiológica conforme RECIST 1.1/iRECIST sob revisão médica.
            </footer>
          </article>
        </section>
      </Modal>
    </aside>
  );
}


