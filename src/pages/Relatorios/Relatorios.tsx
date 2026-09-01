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
import { listClinicalReports, listPatients, saveClinicalReport } from '../../utils/api';
import { readRelatoriosLocais, writeRelatoriosLocais, type RelatorioLocal } from '../../utils/reportStorage';

type FormularioRelatorio = {
  titulo: string;
  pacienteId: string;
  periodo: string;
  status: Relatorio['status'];
};

const formularioVazio: FormularioRelatorio = {
  titulo: '',
  pacienteId: '',
  periodo: '',
  status: 'rascunho',
};

export function Relatorios() {
  const [lista, setLista] = useState<RelatorioLocal[]>(() => readRelatoriosLocais());
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [modalAberto, setModalAberto] = useState(false);
  const [formulario, setFormulario] = useState<FormularioRelatorio>(formularioVazio);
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
    let cancelado = false;
    listClinicalReports()
      .then((reports) => {
        if (cancelado) return;
        setLista(reports);
        writeRelatoriosLocais(reports);
      })
      .catch((error) => {
        if (!cancelado) setErro(error instanceof Error ? error.message : 'Não foi possível carregar os relatórios persistidos.');
      });
    return () => { cancelado = true; };
  }, []);

  useEffect(() => {
    writeRelatoriosLocais(lista);
  }, [lista]);

  const ordenados = useMemo(() => [...lista].sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm, 'pt-BR')), [lista]);

  function abrirModal() {
    setFormulario({ ...formularioVazio, pacienteId: pacientes[0]?.id || '' });
    setModalAberto(true);
    setFeedback(null);
    setErroModal(null);
  }

  async function salvarRelatorio() {
    if (!formulario.titulo.trim()) {
      setErroModal('Informe um título para o relatório.');
      return;
    }
    const paciente = pacientes.find((item) => item.id === formulario.pacienteId);
    try {
      const novo = await saveClinicalReport({
        title: formulario.titulo.trim(),
        patient_id: paciente?.id || null,
        period: formulario.periodo.trim() || 'Sem período',
        status: formulario.status,
        origin: 'manual',
        generated_at: new Date().toISOString(),
      });
      setLista((atual) => [novo, ...atual.filter((item) => item.id !== novo.id)]);
      setModalAberto(false);
      setFeedback('Relatório persistido no banco local e incluído no backup do aplicativo.');
      window.setTimeout(() => setFeedback(null), 4500);
    } catch (error) {
      setErroModal(error instanceof Error ? error.message : 'Não foi possível salvar o relatório.');
    }
  }

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Análise</p>
            <h1 className="pagina__titulo">Relatórios</h1>
            <p className="pagina__descricao">Registros persistidos no banco local, vinculados à simulação auditada quando aplicável.</p>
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

      <Modal open={modalAberto} onClose={() => setModalAberto(false)} title="Novo relatório" description="A autoria e a data são registradas automaticamente a partir da sessão autenticada." footer={<><Button type="button" variant="fantasma" onClick={() => setModalAberto(false)}>Cancelar</Button><Button type="button" onClick={salvarRelatorio}>Salvar</Button></>}>
        {erroModal ? <p className="campo__erro" role="alert" style={{ marginBottom: 12 }}>{erroModal}</p> : null}
        <div className="grade-formulario">
          <Input label="Título" value={formulario.titulo} onChange={(event) => setFormulario((f) => ({ ...f, titulo: event.target.value }))} />
          <Select label="Paciente vinculado" value={formulario.pacienteId} onChange={(event) => setFormulario((f) => ({ ...f, pacienteId: event.target.value }))}>
            <option value="">Não vincular</option>
            {pacientes.map((paciente) => <option key={paciente.id} value={paciente.id}>{paciente.nome} - {paciente.diagnostico}</option>)}
          </Select>
          <Input label="Período" placeholder="Ex.: Abr/2026" value={formulario.periodo} onChange={(event) => setFormulario((f) => ({ ...f, periodo: event.target.value }))} />
          <Select label="Status" value={formulario.status} onChange={(event) => setFormulario((f) => ({ ...f, status: event.target.value as Relatorio['status'] }))}>
            <option value="rascunho">Rascunho</option>
            <option value="finalizado">Finalizado</option>
          </Select>
        </div>
      </Modal>
    </MainLayout>
  );
}
