import type { DragEvent } from 'react';
import type { SimulationTreatment } from '../../types/simulacao';
import { RiskBadge } from '../RiskBadge/RiskBadge';
import './TreatmentCard.css';

/* Propriedades do cartão de tratamento */
type PropsCartaoTratamento = {
  treatment: SimulationTreatment;
  applied: boolean;
  onApply: (treatment: SimulationTreatment) => void;
  compacto?: boolean;
};

/* Cartão de tratamento — arrastável para aplicar no gêmeo digital */
export function TreatmentCard({ treatment, applied, onApply, compacto = false }: PropsCartaoTratamento) {
  /* Registra o ID do tratamento nos dados de arrasto */
  function handleDragStart(event: DragEvent<HTMLElement>) {
    event.dataTransfer.setData('application/gemeo-treatment', treatment.id);
    event.dataTransfer.effectAllowed = 'copy';
  }

  return (
    <article
      className={`cartao-tratamento ${applied ? 'esta-aplicado' : ''} ${compacto ? 'cartao-tratamento--compacto' : ''}`}
      draggable={!applied}
      onDragStart={handleDragStart}
      onClick={() => onApply(treatment)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onApply(treatment);
        }
      }}
      role="button"
      tabIndex={applied ? -1 : 0}
      aria-disabled={applied}
      title={applied ? 'Tratamento já aplicado' : 'Clique ou arraste para aplicar'}
    >
      {/* Ícone colorido conforme o nível de risco do tratamento */}
      <div className={`cartao-tratamento__icone cartao-tratamento__icone--${treatment.risco}`}>{treatment.icone}</div>

      <div className="cartao-tratamento__conteudo">
        <div className="cartao-tratamento__topo">
          <strong>{treatment.nome}</strong>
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
          </>
        ) : (
          <span className="cartao-tratamento__resumo">{treatment.descricao}</span>
        )}
      </div>
    </article>
  );
}
