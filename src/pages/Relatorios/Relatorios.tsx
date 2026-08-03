import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { Input, Select } from '../../components/Input/Input';
import { Modal } from '../../components/Modal/Modal';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { Table } from '../../components/Table/Table';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import type { Relatorio } from '../../types/relatorio';
import type { Paciente } from '../../types/paciente';
import { listPatients } from '../../utils/api';
import { getUsuarioSessao } from '../../utils/session';
import { RELATORIOS_STORAGE_EVENT, readRelatoriosLocais, writeRelatoriosLocais, type RelatorioLocal } from '../../utils/reportStorage';

type FormularioRelatorio = {
  titulo: string;
  pacienteId: string;
  periodo: string;
  autor: string;
  atualizadoEm: string;
  status: Relatorio['status'];
};

const formularioVazio: FormularioRelatorio = {
  titulo: '',
  pacienteId: '',
  periodo: '',
  autor: '',
  atualizadoEm: '',
  status: 'rascunho',
};

export function Relatorios() {
  const usuario = getUsuarioSessao();
  const [lista, setLista] = useState<RelatorioLocal[]>(() => readRelatoriosLocais());
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [modalAberto, setModalAberto] = useState(false);
  const [formulario, setFormulario] = useState<FormularioRelatorio>(() => ({ ...formularioVazio, autor: usuario?.name || '' }));
  const [feedback, setFeedback] = useState<string | null>(null);
  const [erroModal, setErroModal] = useState<string | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    listPatients()
      .then((rows) => {
        setPacientes(rows);
        setFormulario((f) => ({ ...f, pacienteId: f.pacienteId || rows[0]?.id || '' }));
      })
      .catch((error) => setErro(error instanceof Error ? error.message : 'Não foi possível carregar pacientes.'));
  }, []);

  useEffect(() => {
    const atualizarLista = () => setLista(readRelatoriosLocais());
    const atualizarAoVoltar = () => {
      if (document.visibilityState === 'visible') atualizarLista();
    };

    window.addEventListener('focus', atualizarLista);
    window.addEventListener('storage', atualizarLista);
    window.addEventListener(RELATORIOS_STORAGE_EVENT, atualizarLista);
    document.addEventListener('visibilitychange', atualizarAoVoltar);
    return () => {
      window.removeEventListener('focus', atualizarLista);
      window.removeEventListener('storage', atualizarLista);
      window.removeEventListener(RELATORIOS_STORAGE_EVENT, atualizarLista);
      document.removeEventListener('visibilitychange', atualizarAoVoltar);
    };
  }, []);

  useEffect(() => {
    writeRelatoriosLocais(lista);
  }, [lista]);

  const ordenados = useMemo(() => [...lista].sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm, 'pt-BR')), [lista]);

  function abrirModal() {
    setFormulario({ ...formularioVazio, autor: usuario?.name || '', pacienteId: pacientes[0]?.id || '' });
    setModalAberto(true);
    setFeedback(null);
    setErroModal(null);
  }

  function salvarRelatorio() {
    if (!formulario.titulo.trim()) {
      setErroModal('Informe um título para o relatório.');
      return;
    }
    const paciente = pacientes.find((item) => item.id === formulario.pacienteId);
    const hoje = new Date().toLocaleDateString('pt-BR');
    const novo: RelatorioLocal = {
      id: `rel-${Date.now()}`,
      titulo: formulario.titulo.trim(),
      pacienteId: paciente?.id,
      paciente: paciente?.nome,
      periodo: formulario.periodo.trim() || 'Sem periodo',
      autor: formulario.autor.trim() || usuario?.name || 'Profissional logado',
      status: formulario.status,
      origem: 'manual',
      atualizadoEm: formulario.atualizadoEm.trim() || hoje,
    };
    setLista((atual) => [novo, ...atual]);
    setModalAberto(false);
    setFeedback('Relatório adicionado a esta conta.');
    window.setTimeout(() => setFeedback(null), 4500);
  }

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Análise</p>
            <h1 className="pagina__titulo">Relatórios</h1>
            <p className="pagina__descricao">Relatórios locais da conta logada, com paciente associado quando aplicável.</p>
          </div>
          <Button type="button" onClick={abrirModal} aria-haspopup="dialog">Novo relatório</Button>
        </header>

        {feedback ? <div className="feedback-sucesso" role="status">{feedback}</div> : null}
        {erro ? <p className="campo__erro">{erro}</p> : null}

        <Card title="Relatórios salvos">
          {ordenados.length ? (
            <Table<RelatorioLocal>
              data={ordenados}
              getRowKey={(relatorio) => relatorio.id}
              columns={[
                { key: 'titulo', header: 'Título', render: (relatorio) => relatorio.titulo },
                { key: 'paciente', header: 'Paciente', render: (relatorio) => relatorio.paciente || 'Não vinculado' },
                { key: 'periodo', header: 'Período', render: (relatorio) => relatorio.periodo },
                { key: 'autor', header: 'Autor', render: (relatorio) => relatorio.autor },
                { key: 'atualizado', header: 'Atualizado em', render: (relatorio) => relatorio.atualizadoEm },
                { key: 'status', header: 'Status', render: (relatorio) => <StatusBadge status={relatorio.status} /> },
              ]}
            />
          ) : <p className="opaco">Nenhum relatório cadastrado para esta conta.</p>}
        </Card>
      </div>

      <Modal open={modalAberto} onClose={() => setModalAberto(false)} title="Novo relatório" description="Este relatório fica separado por usuário." footer={<><Button type="button" variant="fantasma" onClick={() => setModalAberto(false)}>Cancelar</Button><Button type="button" onClick={salvarRelatorio}>Salvar</Button></>}>
        {erroModal ? <p className="campo__erro" role="alert" style={{ marginBottom: 12 }}>{erroModal}</p> : null}
        <div className="grade-formulario">
          <Input label="Título" value={formulario.titulo} onChange={(event) => setFormulario((f) => ({ ...f, titulo: event.target.value }))} />
          <Select label="Paciente vinculado" value={formulario.pacienteId} onChange={(event) => setFormulario((f) => ({ ...f, pacienteId: event.target.value }))}>
            <option value="">Não vincular</option>
            {pacientes.map((paciente) => <option key={paciente.id} value={paciente.id}>{paciente.nome} - {paciente.diagnostico}</option>)}
          </Select>
          <Input label="Periodo" placeholder="Ex.: Abr/2026" value={formulario.periodo} onChange={(event) => setFormulario((f) => ({ ...f, periodo: event.target.value }))} />
          <Input label="Autor" value={formulario.autor} onChange={(event) => setFormulario((f) => ({ ...f, autor: event.target.value }))} />
          <Input label="Atualizado em" placeholder="DD/MM/AAAA" value={formulario.atualizadoEm} onChange={(event) => setFormulario((f) => ({ ...f, atualizadoEm: event.target.value }))} />
          <Select label="Status" value={formulario.status} onChange={(event) => setFormulario((f) => ({ ...f, status: event.target.value as Relatorio['status'] }))}>
            <option value="rascunho">Rascunho</option>
            <option value="finalizado">Finalizado</option>
          </Select>
        </div>
      </Modal>
    </MainLayout>
  );
}
