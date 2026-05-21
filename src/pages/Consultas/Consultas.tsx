import { useMemo, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { Input, Textarea } from '../../components/Input/Input';
import { Modal } from '../../components/Modal/Modal';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { Table } from '../../components/Table/Table';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { mockConsultas } from '../../data/mockConsultas';
import type { Consulta } from '../../types/consulta';

type FormularioConsulta = {
  paciente: string;
  profissional: string;
  especialidade: string;
  data: string;
  horario: string;
  observacoes: string;
};

const formularioVazio: FormularioConsulta = {
  paciente: '',
  profissional: '',
  especialidade: '',
  data: '',
  horario: '',
  observacoes: '',
};

/* Página de agenda de consultas com tabela de próximos atendimentos */
export function Consultas() {
  const [consultas, setConsultas] = useState<Consulta[]>(() => [...mockConsultas]);
  const [modalAberto, setModalAberto] = useState(false);
  const [formulario, setFormulario] = useState<FormularioConsulta>(formularioVazio);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [erroModal, setErroModal] = useState<string | null>(null);

  const ordenadas = useMemo(
    () => [...consultas].sort((a, b) => `${a.data} ${a.horario}`.localeCompare(`${b.data} ${b.horario}`, 'pt-BR')),
    [consultas],
  );

  function abrirModal() {
    setFormulario(formularioVazio);
    setModalAberto(true);
    setFeedback(null);
    setErroModal(null);
  }

  function salvarConsulta() {
    if (!formulario.paciente.trim() || !formulario.data.trim() || !formulario.horario.trim()) {
      setErroModal('Preencha paciente, data e horário.');
      return;
    }
    const novo: Consulta = {
      id: `ag-${Date.now()}`,
      pacienteId: 'local',
      paciente: formulario.paciente.trim(),
      profissional: formulario.profissional.trim() || 'A definir',
      especialidade: formulario.especialidade.trim() || 'Oncologia',
      data: formulario.data.trim(),
      horario: formulario.horario.trim(),
      status: 'agendada',
    };
    setErroModal(null);
    setConsultas((lista) => [novo, ...lista]);
    setModalAberto(false);
    setFormulario(formularioVazio);
    setFeedback(
      formulario.observacoes.trim()
        ? 'Consulta adicionada à agenda. Observações registradas apenas neste dispositivo.'
        : 'Consulta adicionada à agenda.',
    );
    window.setTimeout(() => setFeedback(null), 4800);
  }

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Agenda</p>
            <h1 className="pagina__titulo">Consultas</h1>
            <p className="pagina__descricao">
              Agenda simulada para acompanhar retornos, revisões de exame e tomada de decisão clínica.
            </p>
          </div>
          <Button type="button" onClick={abrirModal} aria-haspopup="dialog">
            Nova consulta
          </Button>
        </header>

        {feedback ? (
          <div className="feedback-sucesso" role="status">
            {feedback}
          </div>
        ) : null}

        <Card title="Próximas consultas">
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
        </Card>
      </div>

      <Modal
        open={modalAberto}
        onClose={() => setModalAberto(false)}
        title="Nova consulta"
        description="Registro local para demonstração da interface — não há integração com prontuário."
        footer={
          <>
            <Button type="button" variant="fantasma" onClick={() => setModalAberto(false)}>
              Cancelar
            </Button>
            <Button type="button" onClick={salvarConsulta}>
              Salvar consulta
            </Button>
          </>
        }
      >
        {erroModal ? (
          <p className="campo__erro" role="alert" style={{ marginBottom: 12 }}>
            {erroModal}
          </p>
        ) : null}
        <div className="grade-formulario">
          <Input
            label="Nome do paciente"
            value={formulario.paciente}
            onChange={(event) => setFormulario((f) => ({ ...f, paciente: event.target.value }))}
          />
          <Input
            label="Nome do profissional"
            value={formulario.profissional}
            onChange={(event) => setFormulario((f) => ({ ...f, profissional: event.target.value }))}
          />
          <Input
            label="Especialidade"
            value={formulario.especialidade}
            onChange={(event) => setFormulario((f) => ({ ...f, especialidade: event.target.value }))}
          />
          <Input
            label="Data da consulta"
            placeholder="DD/MM/AAAA"
            value={formulario.data}
            onChange={(event) => setFormulario((f) => ({ ...f, data: event.target.value }))}
          />
          <Input
            label="Horário"
            placeholder="HH:MM"
            value={formulario.horario}
            onChange={(event) => setFormulario((f) => ({ ...f, horario: event.target.value }))}
          />
        </div>
        <Textarea
          label="Observações"
          value={formulario.observacoes}
          onChange={(event) => setFormulario((f) => ({ ...f, observacoes: event.target.value }))}
          placeholder="Notas clínicas ou orientações para a equipe."
        />
      </Modal>
    </MainLayout>
  );
}
