import { useNavigate } from 'react-router-dom';
import type { Paciente } from '../../types/paciente';
import type { PacienteComSaude } from '../../utils/patientDisplay';
import { StatusBadge } from '../StatusBadge/StatusBadge';
import './PatientCard.css';

type PropsCartaoPaciente = {
  paciente: Paciente | PacienteComSaude;
};

export function PatientCard({ paciente }: PropsCartaoPaciente) {
  const navigate = useNavigate();
  const statusClinico = 'statusClinico' in paciente ? paciente.statusClinico : paciente.status;
  const rotuloClinico = 'rotuloClinico' in paciente ? paciente.rotuloClinico : undefined;
  const dadosPaciente = paciente as Paciente & Partial<PacienteComSaude>;
  const linha = dadosPaciente.ultimoCiclo || dadosPaciente.protocolo || 'Linha não informada';

  return (
    <article className={`cartao-paciente cartao-paciente--${statusClinico}`}>
      <div className={`cartao-paciente__avatar cartao-paciente__avatar--${statusClinico}`}>
        {paciente.nome.slice(0, 2)}
      </div>

      <div className="cartao-paciente__corpo">
        <div className="cartao-paciente__topo">
          <div>
            <h3>{paciente.nome}</h3>
            <p>{paciente.diagnostico}</p>
          </div>
          <StatusBadge status={statusClinico}>{rotuloClinico}</StatusBadge>
        </div>

        <div className="cartao-paciente__metas">
          <span>Estágio {paciente.estagio || '-'}</span>
          <span>{linha}</span>
        </div>

        <div className="cartao-paciente__rodape">
          <p className="cartao-paciente__resumo">{paciente.resumo}</p>
          <button type="button" onClick={() => navigate(`/pacientes/${paciente.id}`)}>Abrir paciente</button>
        </div>
      </div>
    </article>
  );
}
