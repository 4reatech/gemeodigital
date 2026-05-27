import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { Input, Select, Textarea } from '../../components/Input/Input';
import { Modal } from '../../components/Modal/Modal';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { Table } from '../../components/Table/Table';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import type { Consulta } from '../../types/consulta';
import type { Paciente } from '../../types/paciente';
import { listPatients } from '../../utils/api';
import { getUsuarioSessao } from '../../utils/session';
import { readUserStorage, writeUserStorage } from '../../utils/userStorage';

type FormularioConsulta = {
  pacienteId: string;
  profissional: string;
  especialidade: string;
  data: string;
  horario: string;
  observacoes: string;
};

const formularioVazio: FormularioConsulta = {
  pacienteId: '',
  profissional: '',
  especialidade: '',
  data: '',
  horario: '',
  observacoes: '',
};

export function Consultas() {
  const usuario = getUsuarioSessao();
  const [consultas, setConsultas] = useState<Consulta[]>(() => readUserStorage<Consulta[]>('gemeo-consultas', []));
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [modalAberto, setModalAberto] = useState(false);
  const [formulario, setFormulario] = useState<FormularioConsulta>(() => ({
    ...formularioVazio,
    profissional: usuario?.name || '',
    especialidade: usuario?.specialty || 'Oncologia Clinica',
  }));
  const [feedback, setFeedback] = useState<string | null>(null);
  const [erroModal, setErroModal] = useState<string | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    listPatients()
      .then((rows) => {
        setPacientes(rows);
        setFormulario((f) => ({ ...f, pacienteId: f.pacienteId || rows[0]?.id || '' }));
      })
      .catch((error) => setErro(error instanceof Error ? error.message : 'Nao foi possivel carregar pacientes.'));
  }, []);

  useEffect(() => {
    writeUserStorage('gemeo-consultas', consultas);
  }, [consultas]);

  const ordenadas = useMemo(
    () => [...consultas].sort((a, b) => `${a.data} ${a.horario}`.localeCompare(`${b.data} ${b.horario}`, 'pt-BR')),
    [consultas],
  );

  function abrirModal() {
    setFormulario({ ...formularioVazio, profissional: usuario?.name || '', especialidade: usuario?.specialty || 'Oncologia Clinica', pacienteId: pacientes[0]?.id || '' });
    setModalAberto(true);
    setFeedback(null);
    setErroModal(null);
  }

  function salvarConsulta() {
    const paciente = pacientes.find((item) => item.id === formulario.pacienteId);
    if (!paciente || !formulario.data.trim() || !formulario.horario.trim()) {
      setErroModal('Selecione paciente, data e horario.');
      return;
    }
    const novo: Consulta = {
      id: `ag-${Date.now()}`,
      pacienteId: paciente.id,
      paciente: paciente.nome,
      profissional: formulario.profissional.trim() || usuario?.name || 'Profissional logado',
      especialidade: formulario.especialidade.trim() || usuario?.specialty || 'Oncologia',
      data: formulario.data.trim(),
      horario: formulario.horario.trim(),
      status: 'agendada',
    };
    setConsultas((lista) => [novo, ...lista]);
    setModalAberto(false);
    setFeedback('Consulta adicionada a agenda desta conta.');
    window.setTimeout(() => setFeedback(null), 4800);
  }

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Agenda</p>
            <h1 className="pagina__titulo">Consultas</h1>
            <p className="pagina__descricao">Agenda local da conta logada, vinculada aos pacientes do profissional.</p>
          </div>
          <Button type="button" onClick={abrirModal} aria-haspopup="dialog">Nova consulta</Button>
        </header>

        {feedback ? <div className="feedback-sucesso" role="status">{feedback}</div> : null}
        {erro ? <p className="campo__erro">{erro}</p> : null}

        <Card title="Proximas consultas">
          {ordenadas.length ? (
            <Table<Consulta>
              data={ordenadas}
              getRowKey={(consulta) => consulta.id}
              columns={[
                { key: 'paciente', header: 'Paciente', render: (consulta) => consulta.paciente },
                { key: 'profissional', header: 'Profissional', render: (consulta) => consulta.profissional },
                { key: 'especialidade', header: 'Especialidade', render: (consulta) => consulta.especialidade },
                { key: 'data', header: 'Data', render: (consulta) => `${consulta.data} ${consulta.horario}` },
                { key: 'status', header: 'Status', render: (consulta) => <StatusBadge status={consulta.status} /> },
              ]}
            />
          ) : <p className="opaco">Nenhuma consulta cadastrada para esta conta.</p>}
        </Card>
      </div>

      <Modal open={modalAberto} onClose={() => setModalAberto(false)} title="Nova consulta" description="A consulta fica associada ao usuario logado neste dispositivo." footer={<><Button type="button" variant="fantasma" onClick={() => setModalAberto(false)}>Cancelar</Button><Button type="button" onClick={salvarConsulta}>Salvar consulta</Button></>}>
        {erroModal ? <p className="campo__erro" role="alert" style={{ marginBottom: 12 }}>{erroModal}</p> : null}
        <div className="grade-formulario">
          <Select label="Paciente" value={formulario.pacienteId} onChange={(event) => setFormulario((f) => ({ ...f, pacienteId: event.target.value }))}>
            <option value="" disabled>Selecione</option>
            {pacientes.map((paciente) => <option key={paciente.id} value={paciente.id}>{paciente.nome} - {paciente.diagnostico}</option>)}
          </Select>
          <Input label="Nome do profissional" value={formulario.profissional} onChange={(event) => setFormulario((f) => ({ ...f, profissional: event.target.value }))} />
          <Input label="Especialidade" value={formulario.especialidade} onChange={(event) => setFormulario((f) => ({ ...f, especialidade: event.target.value }))} />
          <Input label="Data da consulta" type="date" value={formulario.data} onChange={(event) => setFormulario((f) => ({ ...f, data: event.target.value }))} />
          <Input label="Horario" type="time" value={formulario.horario} onChange={(event) => setFormulario((f) => ({ ...f, horario: event.target.value }))} />
        </div>
        <Textarea label="Observacoes" value={formulario.observacoes} onChange={(event) => setFormulario((f) => ({ ...f, observacoes: event.target.value }))} placeholder="Notas clinicas ou orientacoes para a equipe." />
      </Modal>
    </MainLayout>
  );
}
