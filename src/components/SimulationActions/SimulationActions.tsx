import './SimulationActions.css';

type PropsAcoesSimulacao = {
  temTratamentos: boolean;
  recalculando: boolean;
  relatorioVisivel: boolean;
  simulacaoPendente: boolean;
  ultimaSimulacaoSalvaEm?: string | null;
  onRecalculate: () => void;
  onAlternarRelatorio: () => void;
  onExportarPdf: () => void;
};

export function SimulationActions({
  temTratamentos,
  recalculando,
  relatorioVisivel,
  simulacaoPendente,
  ultimaSimulacaoSalvaEm,
  onRecalculate,
  onAlternarRelatorio,
  onExportarPdf,
}: PropsAcoesSimulacao) {
  return (
    <div className="acoes-simulacao">
      <button
        className={`acoes-simulacao__primario ${recalculando ? 'esta-carregando' : ''} ${simulacaoPendente ? 'esta-pendente' : ''}`}
        type="button"
        onClick={onRecalculate}
        disabled={!temTratamentos || recalculando}
      >
        {recalculando ? 'Processando e salvando...' : simulacaoPendente ? 'Executar e salvar simulacao' : 'Executar e salvar nova simulacao'}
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
      <small className="acoes-simulacao__motor">
        {ultimaSimulacaoSalvaEm && !simulacaoPendente
          ? `Ultima simulacao salva no backend em ${ultimaSimulacaoSalvaEm}`
          : 'Motor EDO + Monte Carlo + Filtro de Kalman'}
      </small>
    </div>
  );
}
