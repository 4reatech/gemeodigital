import type { DigitalTwinLifecycle as DigitalTwinLifecycleData } from '../../utils/digitalTwinLifecycle';
import './DigitalTwinLifecycle.css';

type Props = {
  lifecycle: DigitalTwinLifecycleData;
};

const confidenceClass: Record<DigitalTwinLifecycleData['confianca']['nivel'], string> = {
  Alta: 'alta',
  Média: 'media',
  Baixa: 'baixa',
};

export function DigitalTwinLifecycle({ lifecycle }: Props) {
  const confidenceLabel = lifecycle.confianca.score != null
    ? `${lifecycle.confianca.nivel} (${Math.round(lifecycle.confianca.score)}%)`
    : lifecycle.confianca.nivel;

  return (
    <details className="ciclo-gemeo" aria-label="Ciclo de evolução do Gêmeo Digital">
      <summary className="ciclo-gemeo__resumo">
        <div className="ciclo-gemeo__resumo-titulo">
          <span>Gêmeo Digital</span>
          <strong>{lifecycle.evolucao.status}</strong>
        </div>

        <dl className="ciclo-gemeo__metricas-rapidas">
          <div>
            <dt>Confiança</dt>
            <dd className={`ciclo-gemeo__nivel ciclo-gemeo__nivel--${confidenceClass[lifecycle.confianca.nivel]}`}>
              {confidenceLabel}
            </dd>
          </div>
          <div>
            <dt>Exames</dt>
            <dd>{lifecycle.evolucao.examesUsados}</dd>
          </div>
          <div>
            <dt>Simulações</dt>
            <dd>{lifecycle.evolucao.simulacoes}</dd>
          </div>
          <div>
            <dt>Parâmetros reais</dt>
            <dd>{lifecycle.evolucao.parametrosIndividualizados}</dd>
          </div>
        </dl>

        <span className="ciclo-gemeo__acao">Ver desempenho</span>
      </summary>

      <div className="ciclo-gemeo__conteudo">
        <div className="ciclo-gemeo__linha-principal">
          <article className="ciclo-gemeo__evolucao">
            <div className="ciclo-gemeo__titulo">
              <span>Evolução do Gêmeo Digital</span>
              <strong>{lifecycle.evolucao.status}</strong>
            </div>
            <dl>
              <div>
                <dt>Versão</dt>
                <dd>{lifecycle.evolucao.versaoModelo}</dd>
              </div>
              <div>
                <dt>Última atualização</dt>
                <dd>{lifecycle.evolucao.ultimaAtualizacao}</dd>
              </div>
              <div>
                <dt>Exames usados</dt>
                <dd>{lifecycle.evolucao.examesUsados}</dd>
              </div>
              <div>
                <dt>Simulações</dt>
                <dd>{lifecycle.evolucao.simulacoes}</dd>
              </div>
              <div>
                <dt>Parâmetros reais</dt>
                <dd>{lifecycle.evolucao.parametrosIndividualizados}</dd>
              </div>
            </dl>
          </article>

          <article className={`ciclo-gemeo__confianca ciclo-gemeo__confianca--${confidenceClass[lifecycle.confianca.nivel]}`}>
            <div className="ciclo-gemeo__titulo">
              <span>Nível de confiança</span>
              <strong>{confidenceLabel}</strong>
            </div>
            <ul>
              {lifecycle.confianca.motivos.map((motivo) => <li key={motivo}>{motivo}</li>)}
            </ul>
          </article>
        </div>

        <div className="ciclo-gemeo__grade">
          <article className="ciclo-gemeo__painel ciclo-gemeo__painel--desempenho">
            <div className="ciclo-gemeo__titulo">
              <span>Desempenho do Gêmeo Digital</span>
              <strong>Previsto x observado</strong>
            </div>
            {lifecycle.desempenho.length ? (
              <div className="ciclo-gemeo__tabela" role="table" aria-label="Comparação entre previsão e observação">
                <div role="row" className="ciclo-gemeo__cabecalho-tabela">
                  <span>Data</span>
                  <span>Previsão</span>
                  <span>Observado</span>
                  <span>Erro</span>
                  <span>Status</span>
                </div>
                {lifecycle.desempenho.map((row) => (
                  <div role="row" key={row.id} className="ciclo-gemeo__linha-tabela">
                    <span>{row.data}</span>
                    <span>{row.previsaoAnterior}</span>
                    <span>{row.observado}</span>
                    <span>{row.erroAbsoluto} · {row.erroPercentual}</span>
                    <span>{row.status}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="ciclo-gemeo__vazio">
                Aguardando exame de imagem posterior a uma simulação auditada para comparar previsão e observação.
              </p>
            )}
          </article>

          <article className="ciclo-gemeo__painel">
            <div className="ciclo-gemeo__titulo">
              <span>Principais fatores considerados</span>
              <strong>Explicabilidade</strong>
            </div>
            {lifecycle.fatores.length ? (
              <div className="ciclo-gemeo__fatores">
                {lifecycle.fatores.map((factor) => (
                  <div key={factor.id} className={`ciclo-gemeo__fator ciclo-gemeo__fator--${factor.direcao}`}>
                    <strong>{factor.fator}</strong>
                    <span>{factor.influencia}</span>
                    <p>{factor.detalhe}</p>
                    <small>{factor.origem}</small>
                  </div>
                ))}
              </div>
            ) : (
              <p className="ciclo-gemeo__vazio">
                Fatores explicáveis aparecerão quando biomarcadores, parâmetros individualizados ou análise de sensibilidade estiverem disponíveis.
              </p>
            )}
          </article>

          <article className="ciclo-gemeo__painel ciclo-gemeo__painel--timeline">
            <div className="ciclo-gemeo__titulo">
              <span>Timeline do Modelo</span>
              <strong>Eventos que mudam o twin</strong>
            </div>
            <div className="ciclo-gemeo__timeline">
              {lifecycle.timeline.map((event) => (
                <div key={event.id} className="ciclo-gemeo__evento">
                  <span>{event.tipo}</span>
                  <strong>{event.titulo}</strong>
                  <p>{event.impactoModelo}</p>
                  <small>{event.data} · {event.origem} · {event.registradoPor}</small>
                </div>
              ))}
            </div>
          </article>
        </div>
      </div>
    </details>
  );
}
