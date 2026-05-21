import { useState } from 'react';
import './ClinicalSafetyNotice.css';

/* Propriedades do aviso de segurança clínica */
type PropsAvisoSeguranca = {
  compact?: boolean;
  defaultOpen?: boolean;
};

/* Aviso de segurança clínica — lembrete de que simulações não substituem decisão médica */
export function ClinicalSafetyNotice({ compact = false, defaultOpen = true }: PropsAvisoSeguranca) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <aside className={`aviso-seguranca ${compact ? 'aviso-seguranca--compacto' : ''}`}>
      <button
        type="button"
        className="aviso-seguranca__cabecalho"
        onClick={() => setIsOpen(!isOpen)}
      >
        <strong>Apoio à decisão clínica</strong>
        <span className="aviso-seguranca__icone">{isOpen ? '▼' : '▶'}</span>
      </button>
      {isOpen && (
        <p>
          As simulações e alertas organizam hipóteses, mas não substituem avaliação médica,
          prontuário completo, protocolo institucional ou validação da equipe assistencial.
        </p>
      )}
    </aside>
  );
}
