import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Input, Select } from '../../components/Input/Input';
import { PatientCard } from '../../components/PatientCard/PatientCard';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { mockPacientes } from '../../data/mockPacientes';
import './Pacientes.css';

/* Página de listagem de pacientes com busca e filtro por status */
export function Pacientes() {
  const navigate = useNavigate();
  const [busca, setBusca] = useState('');
  const [status, setStatus] = useState('todos');

  /* Filtra os pacientes conforme busca e status selecionado */
  const pacientes = useMemo(() => {
    return mockPacientes.filter((paciente) => {
      const matchBusca = `${paciente.nome} ${paciente.nomeCompleto} ${paciente.diagnostico}`.toLowerCase().includes(busca.toLowerCase());
      const matchStatus = status === 'todos' || paciente.status === status;
      return matchBusca && matchStatus;
    });
  }, [busca, status]);

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Perfil paciente</p>
            <h1 className="pagina__titulo">Pacientes</h1>
            <p className="pagina__descricao">
              Consulta rápida dos gêmeos digitais, risco atual e estado de acompanhamento.
            </p>
          </div>
          <Button onClick={() => navigate('/pacientes/novo')}>Novo paciente</Button>
        </header>

        {/* Barra de busca e filtro de status */}
        <div className="barra-ferramentas-pacientes">
          <Input label="Buscar" value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Nome ou diagnostico" />
          <Select label="Status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="todos">Todos</option>
            <option value="critico">Critico</option>
            <option value="atencao">Atencao</option>
            <option value="estavel">Estavel</option>
          </Select>
        </div>

        {/* Grade de cartões de pacientes */}
        <section className="grade-pacientes">
          {pacientes.map((paciente) => <PatientCard key={paciente.id} paciente={paciente} />)}
        </section>
      </div>
    </MainLayout>
  );
}
