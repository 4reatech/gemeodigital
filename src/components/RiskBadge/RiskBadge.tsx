import type { TreatmentRisk } from '../../types/simulacao';
import './RiskBadge.css';

/* Propriedades do emblema de risco */
type PropsEmblemaRisco = {
  risco: TreatmentRisk;
};

/* Rótulos legíveis para cada nível de risco */
const rotulo: Record<TreatmentRisk, string> = {
  baixo: 'Baixo risco',
  medio: 'Risco médio',
  alto: 'Alto risco',
};

/* Emblema colorido que indica o nível de risco de um tratamento simulado */
export function RiskBadge({ risco }: PropsEmblemaRisco) {
  return <span className={`emblema-risco emblema-risco--${risco}`}>{rotulo[risco]}</span>;
}
