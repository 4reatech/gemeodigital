import type { SimulationTreatment } from '../../types/simulacao';
import './AppliedTreatmentChip.css';

/* Propriedades da etiqueta de tratamento aplicado */
type PropsEtiquetaAplicada = {
  treatment: SimulationTreatment;
  onRemove: (id: string) => void;
  compact?: boolean;
  pequeno?: boolean;
  pending?: boolean;
};

/* Etiqueta removÃ­vel que representa um tratamento aplicado ao Onconexo */
export function AppliedTreatmentChip({ treatment, onRemove, compact = false, pequeno = false, pending = false }: PropsEtiquetaAplicada) {
  return (
    /* BotÃ£o clicÃ¡vel que remove o tratamento ao ser pressionado */
    <button className={`etiqueta-aplicada etiqueta-aplicada--${treatment.risco} ${compact ? 'etiqueta-aplicada--compacta' : ''} ${pequeno ? 'etiqueta-aplicada--pequena' : ''} ${pending ? 'etiqueta-aplicada--pendente' : ''}`} type="button" onClick={() => onRemove(treatment.id)}>
      {/* Nome do tratamento */}
      {pending ? <small aria-hidden="true" className="etiqueta-aplicada__status">aguardando</small> : null}
      <span>{treatment.nome}</span>
      {/* Ãcone de remoÃ§Ã£o */}
      <strong aria-hidden="true">Ã—</strong>
    </button>
  );
}


