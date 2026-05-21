import type { SimulationTreatment } from '../../types/simulacao';
import './AppliedTreatmentChip.css';

/* Propriedades da etiqueta de tratamento aplicado */
type PropsEtiquetaAplicada = {
  treatment: SimulationTreatment;
  onRemove: (id: string) => void;
  compact?: boolean;
  pequeno?: boolean;
};

/* Etiqueta removível que representa um tratamento aplicado ao gêmeo digital */
export function AppliedTreatmentChip({ treatment, onRemove, compact = false, pequeno = false }: PropsEtiquetaAplicada) {
  return (
    /* Botão clicável que remove o tratamento ao ser pressionado */
    <button className={`etiqueta-aplicada etiqueta-aplicada--${treatment.risco} ${compact ? 'etiqueta-aplicada--compacta' : ''} ${pequeno ? 'etiqueta-aplicada--pequena' : ''}`} type="button" onClick={() => onRemove(treatment.id)}>
      {/* Nome do tratamento */}
      <span>{treatment.nome}</span>
      {/* Ícone de remoção */}
      <strong aria-hidden="true">×</strong>
    </button>
  );
}
