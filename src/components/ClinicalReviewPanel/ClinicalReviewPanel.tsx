import { useState } from 'react';
import type { Paciente } from '../../types/paciente';
import { getClinicalReview } from '../../utils/clinicalDecisionSupport';
import { StatusBadge } from '../StatusBadge/StatusBadge';
import './ClinicalReviewPanel.css';

/* Propriedades do painel de revisão clínica */
type PropsRevisaoClinica = {
  paciente: Paciente;
  compact?: boolean;
  defaultOpen?: boolean;
};

/* Painel de revisão clínica — sinalizadores de segurança, pendências e checklist */
export function ClinicalReviewPanel({ paciente, compact = false, defaultOpen = true }: PropsRevisaoClinica) {
  const revisao = getClinicalReview(paciente);
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <section className={`revisao-clinica ${compact ? 'revisao-clinica--compacta' : ''}`}>
      {/* Cabeçalho clicável com perfil oncológico e emblema de status */}
      <button
        type="button"
        className="revisao-clinica__cabecalho"
        onClick={() => setIsOpen(!isOpen)}
      >
        <div>
          <span>Revisão clínica</span>
          <h2>{revisao.profileLabel}</h2>
        </div>
        <div className="revisao-clinica__cabecalho-direita">
          <StatusBadge status={paciente.status} />
          <span className="revisao-clinica__icone">{isOpen ? '▼' : '▶'}</span>
        </div>
      </button>

      {isOpen && (
        <>
          {/* Grade de sinalizadores de segurança clínica */}
          <div className="revisao-clinica__sinalizadores">
            {revisao.safetyFlags.map((flag) => (
              <article key={flag.label} className={`revisao-clinica__sinalizador revisao-clinica__sinalizador--${flag.status}`}>
                <strong>{flag.label}</strong>
                <p>{flag.detail}</p>
              </article>
            ))}
          </div>

          {/* Seções detalhadas — ocultas no modo compacto */}
          {!compact ? (
            <>
              <div className="revisao-clinica__secao">
                <h3>Dados que devem estar claros antes da decisão</h3>
                <ul>
                  {revisao.requiredData.slice(0, 6).map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>

              <div className="revisao-clinica__secao">
                <h3>Pendências no mock atual</h3>
                <ul>
                  {revisao.missingData.length
                    ? revisao.missingData.map((item) => <li key={item}>{item}</li>)
                    : <li>Nenhuma pendência crítica simulada.</li>}
                </ul>
              </div>

              <div className="revisao-clinica__secao">
                <h3>Checklist mínimo</h3>
                <ul>
                  {revisao.checklist.map((item) => <li key={item}>{item}</li>)}
                </ul>
              </div>
            </>
          ) : null}
        </>
      )}
    </section>
  );
}
