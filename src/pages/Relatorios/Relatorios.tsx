import { useMemo, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { Input, Select } from '../../components/Input/Input';
import { Modal } from '../../components/Modal/Modal';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { Table } from '../../components/Table/Table';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { mockRelatorios } from '../../data/mockRelatorios';
import type { Relatorio } from '../../types/relatorio';

type FormularioRelatorio = {
  titulo: string;
  periodo: string;
  autor: string;
  atualizadoEm: string;
  status: Relatorio['status'];
};

const formularioVazio: FormularioRelatorio = {
  titulo: '',
  periodo: '',
  autor: '',
  atualizadoEm: '',
  status: 'rascunho',
};

/* Página de relatórios clínicos — risco, toxicidade e resposta ao tratamento */
export function Relatorios() {
  const [lista, setLista] = useState<Relatorio[]>(() => [...mockRelatorios]);
  const [modalAberto, setModalAberto] = useState(false);
  const [formulario, setFormulario] = useState<FormularioRelatorio>(formularioVazio);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [erroModal, setErroModal] = useState<string | null>(null);

  const ordenados = useMemo(
    () => [...lista].sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm, 'pt-BR')),
    [lista],
  );

  function abrirModal() {
    setFormulario(formularioVazio);
    setModalAberto(true);
    setFeedback(null);
    setErroModal(null);
  }

  function salvarRelatorio() {
    if (!formulario.titulo.trim()) {
      setErroModal('Informe um título para o relatório.');
      return;
    }
    const hoje = new Date().toLocaleDateString('pt-BR');
    const novo: Relatorio = {
      id: `rel-${Date.now()}`,
      titulo: formulario.titulo.trim(),
      periodo: formulario.periodo.trim() || '—',
      autor: formulario.autor.trim() || 'Equipe Gêmeo Digital',
      status: formulario.status,
      atualizadoEm: formulario.atualizadoEm.trim() || hoje,
    };
    setErroModal(null);
    setLista((atual) => [novo, ...atual]);
    setModalAberto(false);
    setFormulario(formularioVazio);
    setFeedback('Relatório adicionado à lista local.');
    window.setTimeout(() => setFeedback(null), 4500);
  }

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Análise</p>
            <h1 className="pagina__titulo">Relatórios</h1>
            <p className="pagina__descricao">
              Relatórios clínicos simulados para risco, toxicidade e resposta ao tratamento.
            </p>
          </div>
          <Button type="button" onClick={abrirModal} aria-haspopup="dialog">
            Novo relatório
          </Button>
        </header>

        {feedback ? (
          <div className="feedback-sucesso" role="status">
            {feedback}
          </div>
        ) : null}

        <Card title="Relatórios salvos">
          <Table<Relatorio>
            data={ordenados}
            getRowKey={(relatorio) => relatorio.id}
            columns={[
              { key: 'titulo', header: 'Título', render: (relatorio) => relatorio.titulo },
              { key: 'periodo', header: 'Período', render: (relatorio) => relatorio.periodo },
              { key: 'autor', header: 'Autor', render: (relatorio) => relatorio.autor },
              { key: 'atualizado', header: 'Atualizado em', render: (relatorio) => relatorio.atualizadoEm },
              { key: 'status', header: 'Status', render: (relatorio) => <StatusBadge status={relatorio.status} /> },
            ]}
          />
        </Card>
      </div>

      <Modal
        open={modalAberto}
        onClose={() => setModalAberto(false)}
        title="Novo relatório"
        description="Campos alinhados ao modelo existente da tabela — persistência apenas local."
        footer={
          <>
            <Button type="button" variant="fantasma" onClick={() => setModalAberto(false)}>
              Cancelar
            </Button>
            <Button type="button" onClick={salvarRelatorio}>
              Salvar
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
            label="Título"
            value={formulario.titulo}
            onChange={(event) => setFormulario((f) => ({ ...f, titulo: event.target.value }))}
          />
          <Input
            label="Período"
            placeholder="Ex.: Abr/2026"
            value={formulario.periodo}
            onChange={(event) => setFormulario((f) => ({ ...f, periodo: event.target.value }))}
          />
          <Input
            label="Autor"
            value={formulario.autor}
            onChange={(event) => setFormulario((f) => ({ ...f, autor: event.target.value }))}
          />
          <Input
            label="Atualizado em"
            placeholder="DD/MM/AAAA"
            value={formulario.atualizadoEm}
            onChange={(event) => setFormulario((f) => ({ ...f, atualizadoEm: event.target.value }))}
          />
          <Select
            label="Status"
            value={formulario.status}
            onChange={(event) =>
              setFormulario((f) => ({ ...f, status: event.target.value as Relatorio['status'] }))
            }
          >
            <option value="rascunho">Rascunho</option>
            <option value="finalizado">Finalizado</option>
          </Select>
        </div>
      </Modal>
    </MainLayout>
  );
}
