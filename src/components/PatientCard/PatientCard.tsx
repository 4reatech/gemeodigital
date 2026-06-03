import { useNavigate } from 'react-router-dom';
import type { Paciente } from '../../types/paciente';
import type { PacienteComSaude } from '../../utils/patientDisplay';
import { StatusBadge } from '../StatusBadge/StatusBadge';
import './PatientCard.css';

/* Propriedades do cartão de paciente */
type PropsCartaoPaciente = {
  paciente: Paciente | PacienteComSaude;
};

/* Cartão resumido de paciente — exibe avatar, nome, diagnóstico e status */
export function PatientCard({ paciente }: PropsCartaoPaciente) {
  const navigate = useNavigate();
  const statusClinico = 'statusClinico' in paciente ? paciente.statusClinico : paciente.status;
  const rotuloClinico = 'rotuloClinico' in paciente ? paciente.rotuloClinico : undefined;

  return (
    <article className="cartao-paciente">
      {/* Avatar com iniciais do nome, colorido conforme o status clínico */}
      <div className={`cartao-paciente__avatar cartao-paciente__avatar--${statusClinico}`}>
        {paciente.nome.slice(0, 2)}
      </div>

      <div className="cartao-paciente__corpo">
        <div className="cartao-paciente__topo">
          <div>
            <h3>{paciente.nome}</h3>
            <p>ID #{paciente.id} - {paciente.diagnostico}</p>
          </div>
          {/* Emblema de status clínico */}
          <StatusBadge status={statusClinico}>{rotuloClinico}</StatusBadge>
        </div>

        {/* Resumo clínico do paciente */}
        <p className="cartao-paciente__resumo">{paciente.resumo}</p>

        {/* Botão para abrir o painel completo do paciente */}
        <button type="button" onClick={() => navigate(`/pacientes/${paciente.id}`)}>Ver painel</button>
      </div>
    </article>
  );
}
