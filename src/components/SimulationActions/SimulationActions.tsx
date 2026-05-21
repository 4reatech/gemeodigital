import './SimulationActions.css';

type PropsAcoesSimulacao = {
  temTratamentos: boolean;
  recalculando: boolean;
  relatorioVisivel: boolean;
  onRecalculate: () => void;
  onAlternarRelatorio: () => void;
  onExportarPdf: () => void;
};

export function SimulationActions({
  temTratamentos,
  recalculando,
  relatorioVisivel,
  onRecalculate,
  onAlternarRelatorio,
  onExportarPdf,
}: PropsAcoesSimulacao) {
  return (
    <div className="acoes-simulacao">
      <button
        className={`acoes-simulacao__primario ${recalculando ? 'esta-carregando' : ''}`}
        type="button"
        onClick={onRecalculate}
      >
        {recalculando ? 'Recalculando…' : 'Executar nova simulação'}
      </button>
      <button
        className="acoes-simulacao__secundario"
        type="button"
        onClick={onAlternarRelatorio}
        disabled={!temTratamentos}
      >
        {relatorioVisivel ? 'Ocultar relatório' : 'Gerar relatório detalhado'}
      </button>
      <button
        className="acoes-simulacao__pdf"
        type="button"
        onClick={onExportarPdf}
        disabled={!temTratamentos}
      >
        Exportar PDF
      </button>
      <small className="acoes-simulacao__motor">Motor bayesiano + Filtro de Kalman</small>
    </div>
  );
}
