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

/* Etiqueta removível que representa um tratamento aplicado ao gêmeo digital */
export function AppliedTreatmentChip({ treatment, onRemove, compact = false, pequeno = false, pending = false }: PropsEtiquetaAplicada) {
  return (
    /* Botão clicável que remove o tratamento ao ser pressionado */
    <button className={`etiqueta-aplicada etiqueta-aplicada--${treatment.risco} ${compact ? 'etiqueta-aplicada--compacta' : ''} ${pequeno ? 'etiqueta-aplicada--pequena' : ''} ${pending ? 'etiqueta-aplicada--pendente' : ''}`} type="button" onClick={() => onRemove(treatment.id)}>
      {/* Nome do tratamento */}
      {pending ? <small aria-hidden="true" className="etiqueta-aplicada__status">aguardando</small> : null}
      <span>{treatment.nome}</span>
      {/* Ícone de remoção */}
      <strong aria-hidden="true">×</strong>
    </button>
  );
}
