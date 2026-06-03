import type { MetricaClinica } from '../../types/paciente';
import './MetricCard.css';

/* Propriedades do cartão de métrica clínica */
type PropsCartaoMetrica = {
  metric: MetricaClinica;
};

/* Cartão de métrica clínica — exibe nome, valor e faixa de referência */
export function MetricCard({ metric }: PropsCartaoMetrica) {
  const semDados = String(metric.valor).trim() === '-';
  return (
    <article className={`cartao-metrica cartao-metrica--${metric.status} ${semDados ? 'cartao-metrica--sem-dados' : ''}`.trim()}>
      {/* Nome da métrica (ex.: Hemoglobina, NLR) */}
      <span className="cartao-metrica__nome">{metric.nome}</span>
      {/* Valor atual com unidade opcional */}
      <strong>{metric.valor}{metric.unidade ? <small> {metric.unidade}</small> : null}</strong>
      {/* Faixa de referência esperada */}
      <span className="cartao-metrica__referencia">ref: {metric.referencia}</span>
    </article>
  );
}
