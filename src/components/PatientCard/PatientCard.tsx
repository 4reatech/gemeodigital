import { useNavigate } from 'react-router-dom';
import type { Paciente } from '../../types/paciente';
import { StatusBadge } from '../StatusBadge/StatusBadge';
import './PatientCard.css';

/* Propriedades do cartão de paciente */
type PropsCartaoPaciente = {
  paciente: Paciente;
};

/* Cartão resumido de paciente — exibe avatar, nome, diagnóstico e status */
export function PatientCard({ paciente }: PropsCartaoPaciente) {
  const navigate = useNavigate();

  return (
    <article className="cartao-paciente">
      {/* Avatar com iniciais do nome, colorido conforme o status clínico */}
      <div className={`cartao-paciente__avatar cartao-paciente__avatar--${paciente.status}`}>
        {paciente.nome.slice(0, 2)}
      </div>

      <div className="cartao-paciente__corpo">
        <div className="cartao-paciente__topo">
          <div>
            <h3>{paciente.nome}</h3>
            <p>ID #{paciente.id} - {paciente.diagnostico}</p>
          </div>
          {/* Emblema de status clínico */}
          <StatusBadge status={paciente.status} />
        </div>

        {/* Resumo clínico do paciente */}
        <p className="cartao-paciente__resumo">{paciente.resumo}</p>

        {/* Botão para abrir o painel completo do paciente */}
        <button type="button" onClick={() => navigate(`/pacientes/${paciente.id}`)}>Ver painel</button>
      </div>
    </article>
  );
}
