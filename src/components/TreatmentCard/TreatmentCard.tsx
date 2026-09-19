import type { DragEvent } from 'react';
import type { SimulationTreatment } from '../../types/simulacao';
import { RiskBadge } from '../RiskBadge/RiskBadge';
import './TreatmentCard.css';

/* Propriedades do cartão de tratamento */
type PropsCartaoTratamento = {
  treatment: SimulationTreatment;
  applied: boolean;
  conflictReason?: string;
  onApply: (treatment: SimulationTreatment) => void;
  compacto?: boolean;
  disabled?: boolean;
};

/* Cartão de tratamento — arrastável para aplicar no Onconexo */
export function TreatmentCard({ treatment, applied, conflictReason = '', onApply, compacto = false, disabled = false }: PropsCartaoTratamento) {
  const bloqueadoPeloCatalogo = treatment.simulatable === false || treatment.eligible === false;
  const bloqueadoPorConflito = Boolean(conflictReason);
  const efetivamenteDesabilitado = disabled || bloqueadoPeloCatalogo || bloqueadoPorConflito;
  const motivoBloqueio = bloqueadoPorConflito
    ? conflictReason
    : treatment.simulationBlockReason || 'Os critérios necessários para este cenário ainda não foram confirmados.';
  const mensagemBloqueio = `Não disponível para simulação neste paciente: ${motivoBloqueio}`;

  /* Registra o ID do tratamento nos dados de arrasto */
  function handleDragStart(event: DragEvent<HTMLElement>) {
    if (efetivamenteDesabilitado || applied) {
      event.preventDefault();
      return;
    }
    event.dataTransfer.setData('application/gemeo-treatment', treatment.id);
    event.dataTransfer.effectAllowed = 'copy';
  }

  function handleApply() {
    if (efetivamenteDesabilitado || applied) return;
    onApply(treatment);
  }

  return (
    <article
      className={`cartao-tratamento ${applied ? 'esta-aplicado' : ''} ${compacto ? 'cartao-tratamento--compacto' : ''} ${efetivamenteDesabilitado ? 'esta-desabilitado' : ''} ${bloqueadoPorConflito ? 'tem-conflito' : ''}`}
      draggable={!applied && !efetivamenteDesabilitado}
      onDragStart={handleDragStart}
      onClick={handleApply}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handleApply();
        }
      }}
      role="button"
      tabIndex={applied || efetivamenteDesabilitado ? -1 : 0}
      aria-disabled={applied || efetivamenteDesabilitado}
      title={disabled
        ? 'A simulação está temporariamente indisponível até a revisão dos pré-requisitos clínicos.'
        : bloqueadoPorConflito
          ? mensagemBloqueio
        : bloqueadoPeloCatalogo
          ? mensagemBloqueio
          : applied
            ? 'Tratamento já aplicado'
            : 'Clique ou arraste para aplicar'}
    >
      {/* Ícone colorido conforme o nível de risco do tratamento */}
      <div className={`cartao-tratamento__icone cartao-tratamento__icone--${treatment.risco}`}>{treatment.icone}</div>

      <div className="cartao-tratamento__conteudo">
        <div className="cartao-tratamento__topo">
          <div>
            <strong>{treatment.nome}</strong>
            <div className="cartao-tratamento__origem">
              {treatment.sourceKind === 'custom' ? <small>Personalizado</small> : <small>Catálogo curado</small>}
              {bloqueadoPorConflito ? <small className="cartao-tratamento__origem--conflito">Incompatível com a seleção</small> : null}
              {bloqueadoPeloCatalogo ? <small className="cartao-tratamento__origem--bloqueado">Não disponível para este paciente</small> : null}
            </div>
          </div>
          {/* Emblema de risco do tratamento */}
          <RiskBadge risco={treatment.risco} />
        </div>
        {!compacto ? (
          <>
            <span>{treatment.descricao}</span>
            <p>{treatment.indicacao}</p>
            <div className="cartao-tratamento__etiquetas">
              {treatment.biomarcadores.slice(0, 3).map((etiqueta) => (
                <small key={etiqueta}>{etiqueta}</small>
              ))}
            </div>
            <em>{treatment.personalizacao}</em>
            {bloqueadoPeloCatalogo || bloqueadoPorConflito ? (
              <div className="cartao-tratamento__bloqueio" role="note">
                <span>Por que este cenário não pode ser aplicado</span>
                <p>{motivoBloqueio}</p>
              </div>
            ) : null}
            <div className="cartao-tratamento__evidencia">
              <span>Fonte: {treatment.evidenceSources?.[0]?.title || (treatment.sourceKind === 'custom' ? 'informada pelo profissional' : 'revisão pendente')}</span>
              <span>Modelo: {treatment.modelEvidenceLevel || 'não classificado'} · {treatment.validationStatus || 'validação pendente'}</span>
              {treatment.offLabel ? <span>Uso off-label informado</span> : null}
              {treatment.experimental ? <span>Experimental/ensaio clínico informado</span> : null}
            </div>
          </>
        ) : (
          <span className="cartao-tratamento__resumo">
            {bloqueadoPorConflito || bloqueadoPeloCatalogo ? mensagemBloqueio : treatment.descricao}
          </span>
        )}
      </div>
    </article>
  );
}


