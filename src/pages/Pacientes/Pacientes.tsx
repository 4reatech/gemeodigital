import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Input, Select } from '../../components/Input/Input';
import { PatientCard } from '../../components/PatientCard/PatientCard';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import type { Paciente } from '../../types/paciente';
import { listPatients } from '../../utils/api';
import './Pacientes.css';

export function Pacientes() {
  const navigate = useNavigate();
  const [busca, setBusca] = useState('');
  const [status, setStatus] = useState('todos');
  const [pacientesBase, setPacientesBase] = useState<Paciente[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  useEffect(() => {
    listPatients()
      .then(setPacientesBase)
      .catch((error) => setErro(error instanceof Error ? error.message : 'Nao foi possivel carregar pacientes.'))
      .finally(() => setCarregando(false));
  }, []);

  const pacientes = useMemo(() => {
    return pacientesBase.filter((paciente) => {
      const matchBusca = `${paciente.nome} ${paciente.nomeCompleto} ${paciente.diagnostico}`.toLowerCase().includes(busca.toLowerCase());
      const matchStatus = status === 'todos' || paciente.status === status;
      return matchBusca && matchStatus;
    });
  }, [busca, pacientesBase, status]);

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Perfil paciente</p>
            <h1 className="pagina__titulo">Pacientes</h1>
            <p className="pagina__descricao">Pacientes vinculados ao profissional logado.</p>
          </div>
          <Button onClick={() => navigate('/pacientes/novo')}>Novo paciente</Button>
        </header>

        <div className="barra-ferramentas-pacientes">
          <Input label="Buscar" value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Nome ou diagnostico" />
          <Select label="Status" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="todos">Todos</option>
            <option value="critico">Critico</option>
            <option value="atencao">Atencao</option>
            <option value="estavel">Estavel</option>
          </Select>
        </div>

        {carregando ? <p className="opaco">Carregando pacientes...</p> : null}
        {erro ? <p className="campo__erro">{erro}</p> : null}
        {!carregando && !erro && pacientes.length === 0 ? (
          <CardEmpty onCreate={() => navigate('/pacientes/novo')} />
        ) : null}

        <section className="grade-pacientes">
          {pacientes.map((paciente) => <PatientCard key={paciente.id} paciente={paciente} />)}
        </section>
      </div>
    </MainLayout>
  );
}

function CardEmpty({ onCreate }: { onCreate: () => void }) {
  return (
    <div className="cartao-vazio">
      <strong>Nenhum paciente vinculado a esta conta.</strong>
      <p className="opaco">Crie o primeiro paciente para iniciar o acompanhamento do gemeo digital.</p>
      <Button type="button" onClick={onCreate}>Cadastrar paciente</Button>
    </div>
  );
}
