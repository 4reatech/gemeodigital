import type { DragEvent } from 'react';
import type { SimulationTreatment } from '../../types/simulacao';
import { RiskBadge } from '../RiskBadge/RiskBadge';
import './TreatmentCard.css';

/* Propriedades do cartÃ£o de tratamento */
type PropsCartaoTratamento = {
  treatment: SimulationTreatment;
  applied: boolean;
  onApply: (treatment: SimulationTreatment) => void;
  compacto?: boolean;
};

/* CartÃ£o de tratamento â€” arrastÃ¡vel para aplicar no Onconexo */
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
      title={applied ? 'Tratamento jÃ¡ aplicado' : 'Clique ou arraste para aplicar'}
    >
      {/* Ãcone colorido conforme o nÃ­vel de risco do tratamento */}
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


