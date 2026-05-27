import { useEffect, useMemo, useState } from 'react';
import { Card } from '../../components/Card/Card';
import { FileUpload } from '../../components/FileUpload/FileUpload';
import { Select } from '../../components/Input/Input';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { Table } from '../../components/Table/Table';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import type { ExameApi } from '../../utils/api';
import { listAllExams, listPatients, uploadPatientDocument } from '../../utils/api';
import type { Paciente } from '../../types/paciente';

function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(new Error('Nao foi possivel ler o arquivo.'));
    reader.readAsDataURL(file);
  });
}

export function Exames() {
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [exames, setExames] = useState<ExameApi[]>([]);
  const [pacienteSelecionadoId, setPacienteSelecionadoId] = useState('');
  const [erro, setErro] = useState('');
  const [mensagem, setMensagem] = useState('');

  useEffect(() => {
    Promise.all([listPatients(), listAllExams()])
      .then(([patients, exams]) => {
        setPacientes(patients);
        setExames(exams);
        setPacienteSelecionadoId(patients[0]?.id || '');
      })
      .catch((error) => setErro(error instanceof Error ? error.message : 'Nao foi possivel carregar exames.'));
  }, []);

  const pacienteSelecionado = useMemo(
    () => pacientes.find((paciente) => paciente.id === pacienteSelecionadoId),
    [pacienteSelecionadoId, pacientes],
  );

  async function anexarExame(file: File) {
    if (!pacienteSelecionadoId) {
      setErro('Selecione o paciente antes de anexar um exame.');
      return;
    }

    setErro('');
    setMensagem(`Enviando ${file.name} para ${pacienteSelecionado?.nome || 'paciente selecionado'}...`);

    try {
      await uploadPatientDocument({
        patientId: pacienteSelecionadoId,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        contentBase64: await fileToBase64(file),
        documentType: file.type.startsWith('image/') ? 'imagem' : file.type === 'application/pdf' ? 'laudo' : 'outro',
        notes: 'Documento anexado pela central de exames'
      });
      setMensagem(`Exame anexado ao paciente ${pacienteSelecionado?.nome}.`);
      window.setTimeout(() => setMensagem(''), 3500);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel anexar exame.');
      setMensagem('');
    }
  }

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Documentos clinicos</p>
            <h1 className="pagina__titulo">Exames</h1>
            <p className="pagina__descricao">Central de exames vinculada aos pacientes do profissional logado.</p>
          </div>
        </header>

        {erro ? <p className="campo__erro">{erro}</p> : null}
        {mensagem ? <p className="opaco">{mensagem}</p> : null}

        <div className="grade-secoes">
          <Card className="coluna-8" title="Exames processados">
            {exames.length ? (
              <Table<ExameApi>
                data={exames}
                getRowKey={(exame) => exame.id}
                columns={[
                  { key: 'nome', header: 'Exame', render: (exame) => exame.exam_type_name },
                  { key: 'paciente', header: 'Paciente', render: (exame) => <strong>{exame.patient_name}</strong> },
                  { key: 'id', header: 'ID paciente', render: (exame) => exame.patient_id.slice(0, 8) },
                  { key: 'data', header: 'Data', render: (exame) => new Date(exame.collected_at).toLocaleDateString('pt-BR') },
                  { key: 'status', header: 'Status', render: (exame) => <StatusBadge status={exame.is_processed ? 'analisado' : 'pendente'} /> },
                ]}
              />
            ) : <p className="opaco">Nenhum exame processado para esta conta.</p>}
          </Card>

          <Card className="coluna-4" title="Upload com paciente definido">
            <div className="pagina" style={{ gap: 12 }}>
              <Select label="Paciente de destino" value={pacienteSelecionadoId} onChange={(event) => setPacienteSelecionadoId(event.target.value)} required>
                <option value="" disabled>Selecione o paciente</option>
                {pacientes.map((paciente) => <option key={paciente.id} value={paciente.id}>{paciente.nome} - {paciente.diagnostico}</option>)}
              </Select>
              {pacienteSelecionado ? (
                <div className="lista-informacoes">
                  <p><span>Destino do exame</span><strong>{pacienteSelecionado.nomeCompleto}</strong></p>
                  <p><span>ID do gemeo</span><strong>{pacienteSelecionado.id}</strong></p>
                </div>
              ) : <p className="opaco">Crie ou selecione um paciente antes de anexar documentos.</p>}
              <FileUpload title="Enviar exame para o paciente selecionado" onFileSelected={anexarExame} />
            </div>
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
