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
  'Gerando narrativa clínica com Llama...',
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

/* Gera interpretação clínica baseada no nível de risco e tratamentos */
function gerarInterpretacaoClinical(resumo: SimulationSummary, tratamentos: SimulationTreatment[]) {
  const nomes = tratamentos.map((item) => item.nome).join(', ');
  if (resumo.risco === 'alto') {
    return `A combinação ${nomes} produz uma simulação com potencial de resposta, mas o risco agregado supera a zona confortável de segurança. A leitura operacional é de protocolo promissor porém sensível: antes de qualquer decisão real, o caso exigiria revisão de dose, verificação de eventos imuno-mediados, avaliação de função hepática/renal e confirmação de que o benefício projetado justifica a toxicidade.`;
  }
  if (resumo.risco === 'medio') {
    return `A combinação ${nomes} fica em uma faixa intermediária. O modelo sugere possibilidade de benefício clínico, mas a margem de segurança ainda depende de biomarcadores seriados e sintomas. Esse resultado favorece conduta com monitoramento próximo, especialmente nas primeiras horas ou no próximo ciclo, evitando interpretar uma única medida isolada como falha ou sucesso terapêutico.`;
  }
  return `A combinação ${nomes} apresenta risco baixo no modelo simulado e pode ser interpretada como uma estratégia de boa tolerabilidade relativa. Mesmo assim, o relatório preserva vigilância para sinais de toxicidade tardia, porque imunoterapia e terapias alvo podem apresentar eventos clínicos depois da primeira resposta aparente.`;
}

/* Notas de evidência por perfil tumoral */
function obterNotasEvidencia(perfil: SimulationSummary['perfilTumoral']) {
  const notas = {
    cpnpc: [
      'Para CPNPC/NSCLC, o raciocínio combina imunoterapia, quimioterapia e terapias alvo conforme biomarcadores como PD-L1, EGFR, NLR, LDH e ctDNA.',
      'Quando houver piora radiológica sem deterioração proporcional dos biomarcadores, a simulação recomenda cautela antes de classificar progressão como falha definitiva.',
      'A leitura do modelo deve considerar sintomas respiratórios, hemograma, função hepática e sinais de pneumonite ou toxicidade sistêmica.',
    ],
    melanoma: [
      'Para melanoma, a escolha entre checkpoint imune e alvo BRAF/MEK depende da velocidade de resposta desejada, do BRAF V600 e da tolerância individual.',
      'LDH, ECOG, carga tumoral e sintomas cutâneos/gastrointestinais ajudam a diferenciar resposta sustentada, toxicidade e progressão.',
      'Em contexto de imunoterapia, pseudoprogressão deve ser considerada quando a clínica permanece estável e o padrão de biomarcadores não acompanha a imagem.',
    ],
    renal: [
      'Para carcinoma renal, combinações de imunoterapia e TKI podem elevar resposta, mas exigem vigilância de pressão arterial, função renal, diarreia, lipase e fadiga.',
      'A janela terapêutica é especialmente importante porque benefício tumoral e toxicidade renal/metabólica podem evoluir simultaneamente.',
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

/* Texto descritivo sobre o nível de interação entre tratamentos */
function obterTextoInteracao(resumo: SimulationSummary, tratamentos: SimulationTreatment[]) {
  const altoRisco = tratamentos.filter((item) => item.risco === 'alto');
  if (resumo.interacao === 'Alta') {
    return `Interação alta simulada. ${altoRisco.length ? `Itens de maior risco: ${altoRisco.map((item) => item.nome).join(', ')}.` : ''} Recomenda-se revisar dose, sequenciamento e critério de suspensão.`;
  }
  if (resumo.interacao === 'Moderada') {
    return 'Interação moderada simulada. O protocolo pode ser plausível, mas exige monitoramento de laboratório e sintomas antes do próximo ciclo.';
  }
  return 'Interação baixa simulada. Não foram identificadas incompatibilidades críticas no modelo, mantendo necessidade de validação clínica.';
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
}: PropsResultadosSimulacao) {
  const temTratamentos = appliedTreatments.length > 0;
  const [processingIndex, setProcessingIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const relatorio = relatorioPerfilTumoral[summary.perfilTumoral as keyof typeof relatorioPerfilTumoral] || relatorioPerfilTumoral.todos;
  const racional = useMemo(() => gerarRacionalTratamentos(appliedTreatments), [appliedTreatments]);
  const notasEvidencia = obterNotasEvidencia(summary.perfilTumoral);
  const razaoBeneficioRisco = summary.toxicidade > 0 ? Number((summary.beneficio / summary.toxicidade).toFixed(2)) : null;
  const janelaTexto = razaoBeneficioRisco == null
    ? 'Aguardando simulação.'
    : razaoBeneficioRisco > 1.2
      ? 'Benefício claramente favorável.'
      : razaoBeneficioRisco >= 0.8
        ? 'Equilibrio incerto. Monitoramento rigoroso necessário.'
        : 'Risco supera benefício estimado. Considerar alternativa.';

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
      {/* Cabeçalho da coluna de resultados */}
      <header className="resultados-simulacao__cabecalho">
        <span>MÉTRICAS DE IMPACTO E RISCO</span>
        <strong>Resultados previstos</strong>
      </header>

      <section className="cartao-resultado cartao-resultado--beneficio-risco">
        <div className="beneficio-risco">
          <div>
            <span>Benefício esperado</span>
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
          <div><dt>OS referência</dt><dd>{summary.osMedianoMeses != null ? `${summary.osMedianoMeses}m` : 'pendente'}</dd></div>
          <div><dt>Órgãos em risco</dt><dd>{summary.orgaosRisco?.length ? summary.orgaosRisco.join(', ') : 'aguardando'}</dd></div>
        </dl>
        <p>{simulationPending ? 'Tratamentos prontos, mas ainda não executados. Benefício e risco serão salvos após executar a simulação.' : temTratamentos ? summary.alerta : 'Risco dentro da zona segura antes da simulação.'}</p>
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
            <strong>{summary.pseudoProgressionClassification || 'Padrão indeterminado'}</strong>
            <small>Confiança {summary.pseudoProgressionConfidence || 'não informada'}</small>
          </div>
        </div>
        <dl className="lista-indicadores lista-indicadores--compacta">
          <div><dt>Tumor viavel</dt><dd>{summary.viableTumorVolume90d != null ? `${summary.viableTumorVolume90d} cm3` : 'pendente'}</dd></div>
          <div><dt>Massa inflamatoria</dt><dd>{summary.inflammatoryVolume90d != null ? `${summary.inflammatoryVolume90d} cm3` : 'pendente'}</dd></div>
          <div><dt>Volume observado</dt><dd>{summary.observedVolume90d != null ? `${summary.observedVolume90d} cm3` : 'pendente'}</dd></div>
        </dl>
        <p>{summary.pseudoProgressionJustification || 'O modulo separa T(t), M(t) e V(t)=T(t)+M(t) quando a simulação real estiver disponível.'}</p>
      </section>

      {/* Cartão de janela terapêutica — benefício vs risco */}
      <section className={`cartao-resultado cartao-resultado--janela ${summary.risco === 'alto' ? 'esta-alerta' : ''}`}>
        <span className="cartao-resultado__titulo-secao">Janela terapêutica</span>
        <div className="linha-janela">
          <span>Benefício</span>
          <strong>vs</strong>
          <span>Risco</span>
        </div>
        <div className="barras-janela">
          <span style={{ width: `${summary.beneficio}%` }} />
          <span style={{ width: `${summary.toxicidade}%` }} />
        </div>
        <p>{temTratamentos ? `Razao ${razaoBeneficioRisco ?? '--'} - ${janelaTexto}` : 'Aguardando simulação.'}</p>
      </section>

      {/* Cartão de indicadores numéricos */}
      <section className="cartao-resultado">
        <span className="cartao-resultado__titulo-secao">Indicadores</span>
        <dl className="lista-indicadores">
          <div><dt>Interação</dt><dd>{summary.interacao}</dd></div>
          <div><dt>Tempo de efeito</dt><dd>{summary.tempoEfeito}</dd></div>
          <div><dt>Itens aplicados</dt><dd>{appliedTreatments.length}</dd></div>
          <div><dt>Reducao projetada 90d</dt><dd>{summary.chanceResposta}%</dd></div>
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
        <span className="cartao-resultado__titulo-secao">Narrativa clínica</span>
        <p>{summary.previsao}</p>
        {summary.confiancaModelo ? <small>Confiança do modelo: {summary.confiancaModelo}</small> : null}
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
        description={`Gerado em ${rotuloHoje()} para apoiar a análise visual da simulação terapêutica no Onconexo.`}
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
              <p>Gerado em {rotuloHoje()} para apoiar a análise visual da simulação terapêutica no Onconexo.</p>
            </header>

            <div className="relatorio-simulacao__paciente">
              <h3>1. Identificação do caso simulado</h3>
              <dl>
                <div><dt>Paciente</dt><dd>{paciente.nomeCompleto}</dd></div>
                <div><dt>ID</dt><dd>#{paciente.id}</dd></div>
                <div><dt>Diagnóstico</dt><dd>{paciente.diagnostico}</dd></div>
                <div><dt>Estágio</dt><dd>{paciente.estagio}</dd></div>
                <div><dt>Protocolo atual</dt><dd>{paciente.protocolo}</dd></div>
                <div><dt>Score de risco</dt><dd>{paciente.scoreRisco}</dd></div>
              </dl>
            </div>

            <div className="relatorio-simulacao__bloco">
              <h3>2. Contexto oncológico considerado</h3>
              <p>{relatorio.contexto}</p>
              <p>{relatorio.foco}</p>
              <p>
                A simulação integra sinais clínicos, biomarcadores e o histórico recente para estimar uma resposta individualizada.
                O objetivo não é substituir o protocolo institucional, mas organizar hipóteses de benefício, toxicidade e necessidade de confirmação.
              </p>
            </div>

            <div className="relatorio-simulacao__grade">
              <div><strong>{summary.chanceResposta}%</strong><span>Resposta clínica estimada</span></div>
              <div><strong>{summary.toxicidade}%</strong><span>Toxicidade estimada</span></div>
              <div><strong>{summary.interacao}</strong><span>Risco de interação</span></div>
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
              {racional.length ? racional.map((item) => <p key={item}>{item}</p>) : <p>A combinação atual usa intervenções gerais de suporte e avaliação.</p>}
              {appliedTreatments.map((item) => (
                <p key={`detalhe-${item.id}`}>
                  <strong>{item.nome}:</strong> {item.personalizacao} Tempo de efeito estimado: {item.tempoEfeito}. Indicação simulada: {item.indicacao}.
                </p>
              ))}
            </div>

            <div className="relatorio-simulacao__bloco">
              <h3>5. Interpretação mecanística</h3>
              <p>{gerarInterpretacaoClinical(summary, appliedTreatments)}</p>
              <p>
                A curva de 90 dias sugere uma tendência relativa de carga tumoral, não uma predição absoluta. Alterações em sintomas,
                novos exames ou variação laboratorial devem recalibrar o Onconexo antes de consolidar uma decisão.
              </p>
            </div>

            <footer>Página 2/3 - Racional terapêutico e mecanismos esperados</footer>
          </article>

          {/* Página 3: Segurança e conduta */}
          <article className="relatorio-simulacao__pagina">
            <header>
              <span>Segurança e conduta simulada</span>
              <h2>Riscos, acompanhamento e recomendação</h2>
            </header>

            <div className="relatorio-simulacao__bloco">
              <h3>6. Interações, toxicidade e segurança</h3>
              <p>{obterTextoInteracao(summary, appliedTreatments)}</p>
              <p>{summary.alerta}</p>
              <p>
                O risco de toxicidade foi estimado em {summary.toxicidade}%, com interação {summary.interacao.toLowerCase()}.
                Esse valor combina risco basal do paciente, número de tratamentos aplicados, terapias de maior risco e possível sobreposição imunológica.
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
              <h3>8. Recomendação simulada</h3>
              <p>{summary.recomendacao}</p>
              <p>
                Se houver divergência entre imagem e estabilidade clínica, o relatório recomenda considerar reavaliação seriada
                e confirmação de progressão antes de suspender uma terapia potencialmente eficaz, especialmente em contexto de imunoterapia.
              </p>
            </div>

            <div className="relatorio-simulacao__bloco">
              <h3>9. Limites do modelo</h3>
              <p className="relatorio-simulacao__aviso">
                Este relatório é uma simulação de interface para apoio visual. Não substitui julgamento médico, revisão por equipe assistencial,
                protocolos institucionais, bula, diretrizes locais ou avaliação individual completa. A exportação em PDF serve para análise e discussão do caso.
              </p>
            </div>

            <footer>
              Página 3/3 - Base conceitual: NCI PDQ para CPNPC, melanoma e carcinoma renal; critério iRECIST para progressão não confirmada em imunoterapia.
            </footer>
          </article>
        </section>
      </Modal>
    </aside>
  );
}


