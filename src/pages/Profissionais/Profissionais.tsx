import { useMemo, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { Input } from '../../components/Input/Input';
import { Modal } from '../../components/Modal/Modal';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { Table } from '../../components/Table/Table';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { mockProfissionais } from '../../data/mockProfissionais';
import type { Profissional } from '../../types/profissional';

type FormularioConvite = {
  nome: string;
  crm: string;
  hospital: string;
  especialidade: string;
  email: string;
};

const formularioVazio: FormularioConvite = {
  nome: '',
  crm: '',
  hospital: '',
  especialidade: '',
  email: '',
};

/* Página de gestão de profissionais da equipe multiprofissional */
export function Profissionais() {
  const [lista, setLista] = useState<Profissional[]>(() => [...mockProfissionais]);
  const [modalAberto, setModalAberto] = useState(false);
  const [formulario, setFormulario] = useState<FormularioConvite>(formularioVazio);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [erroModal, setErroModal] = useState<string | null>(null);

  const linhasOrdenadas = useMemo(
    () => [...lista].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    [lista],
  );

  function abrirModal() {
    setFormulario(formularioVazio);
    setModalAberto(true);
    setFeedback(null);
    setErroModal(null);
  }

  function confirmarConvite() {
    if (!formulario.nome.trim() || !formulario.email.trim()) {
      setErroModal('Preencha pelo menos nome e e-mail profissional.');
      return;
    }
    const novo: Profissional = {
      id: `conv-${Date.now()}`,
      nome: formulario.nome.trim(),
      crm: formulario.crm.trim() || '—',
      especialidade: formulario.especialidade.trim() || 'Não informado',
      instituicao: formulario.hospital.trim() || 'Não informado',
      email: formulario.email.trim(),
      status: 'convidado',
    };
    setLista((atual) => [novo, ...atual]);
    setErroModal(null);
    setModalAberto(false);
    setFormulario(formularioVazio);
    setFeedback('Convite registrado localmente. O profissional aparece na lista como convidado.');
    window.setTimeout(() => setFeedback(null), 5000);
  }

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Equipe</p>
            <h1 className="pagina__titulo">Profissionais</h1>
            <p className="pagina__descricao">
              Equipe multiprofissional autorizada a acessar os gêmeos digitais oncológicos.
            </p>
          </div>
          <Button type="button" onClick={abrirModal} aria-haspopup="dialog">
            Convidar profissionais
          </Button>
        </header>

        {feedback ? (
          <div className="feedback-sucesso" role="status">
            {feedback}
          </div>
        ) : null}

        <Card title="Equipe cadastrada">
          <Table<Profissional>
            data={linhasOrdenadas}
            getRowKey={(profissional) => profissional.id}
            columns={[
              { key: 'nome', header: 'Nome', render: (profissional) => profissional.nome },
              { key: 'crm', header: 'CRM', render: (profissional) => profissional.crm },
              { key: 'especialidade', header: 'Especialidade', render: (profissional) => profissional.especialidade },
              { key: 'instituicao', header: 'Instituição', render: (profissional) => profissional.instituicao },
              { key: 'status', header: 'Status', render: (profissional) => <StatusBadge status={profissional.status} /> },
            ]}
          />
        </Card>
      </div>

      <Modal
        open={modalAberto}
        onClose={() => setModalAberto(false)}
        title="Convidar profissional"
        description="Os dados são salvos apenas neste navegador, sem envio a servidores."
        footer={
          <>
            <Button type="button" variant="fantasma" onClick={() => setModalAberto(false)}>
              Cancelar
            </Button>
            <Button type="button" onClick={confirmarConvite}>
              Convidar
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
            label="Nome do profissional"
            value={formulario.nome}
            onChange={(event) => setFormulario((f) => ({ ...f, nome: event.target.value }))}
            autoComplete="name"
            placeholder="Nome completo"
          />
          <Input
            label="CRM"
            value={formulario.crm}
            onChange={(event) => setFormulario((f) => ({ ...f, crm: event.target.value }))}
            placeholder="UF-000000"
          />
          <Input
            label="Hospital"
            value={formulario.hospital}
            onChange={(event) => setFormulario((f) => ({ ...f, hospital: event.target.value }))}
          />
          <Input
            label="Especialidade"
            value={formulario.especialidade}
            onChange={(event) => setFormulario((f) => ({ ...f, especialidade: event.target.value }))}
          />
          <Input
            label="E-mail profissional"
            type="email"
            value={formulario.email}
            onChange={(event) => setFormulario((f) => ({ ...f, email: event.target.value }))}
            autoComplete="email"
            placeholder="nome@instituicao.br"
          />
        </div>
      </Modal>
    </MainLayout>
  );
}
