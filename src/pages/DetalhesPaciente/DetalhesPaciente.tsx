import { useEffect, useMemo, useState } from 'react';
import { ClinicalExamSections } from '../../components/ClinicalExamSections/ClinicalExamSections';
import { ClinicalDocumentViewerFromApi } from '../../components/ClinicalDocumentViewer/ClinicalDocumentViewer';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { FileUpload } from '../../components/FileUpload/FileUpload';
import { MetricCard } from '../../components/MetricCard/MetricCard';
import { Modal } from '../../components/Modal/Modal';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { Tabs } from '../../components/Tabs/Tabs';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { useSessaoSimulacao } from '../../contexts/SessaoSimulacaoContext';
import type { DocumentoPacienteApi } from '../../utils/api';
import { getPatient, listPatientDocuments, uploadPatientDocument } from '../../utils/api';
import { createClinicalExam, getLatestBiomarkers } from '../../utils/api';
import type { BiomarkerSnapshot } from '../../utils/api';
import { AVISO_ARQUIVO_INVALIDO, processarDocumentoClinico } from '../../utils/clinicalDocument';
import { compararDocumentoComAnterior, secoesDoDocumento } from '../../utils/examComparison';
import { calcularSaudePaciente, resumoDocumentoCard } from '../../utils/patientHealth';
import type { Paciente } from '../../types/paciente';
import './DetalhesPaciente.css';

const abas = [
  { id: 'dados', label: 'Dados e Exames' },
  { id: 'historico', label: 'Historico' },
  { id: 'sintomas', label: 'Sintomas diarios' },
  { id: 'upload', label: 'Upload exames' },
];

const sintomasDisponiveis = ['Fadiga', 'Nausea', 'Febre', 'Tosse', 'Diarreia', 'Dispneia', 'Dor abdominal', 'Prurido'];

type RegistroSintoma = {
  id: string;
  nome: string;
  intensidade: number;
  data: string;
  observacao: string;
};

function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(new Error('Nao foi possivel ler o arquivo.'));
    reader.readAsDataURL(file);
  });
}

export function DetalhesPaciente() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { iniciarSimulacao } = useSessaoSimulacao();
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const [documentos, setDocumentos] = useState<DocumentoPacienteApi[]>([]);
  const [aba, setAba] = useState('dados');
  const [modalExame, setModalExame] = useState(false);
  const [documentoSelecionadoId, setDocumentoSelecionadoId] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [uploadStatus, setUploadStatus] = useState('');
  const [biomarkers, setBiomarkers] = useState<BiomarkerSnapshot | null>(null);
  const [biomarkerForm, setBiomarkerForm] = useState({ neutrophils: '', lymphocytes: '', ldh: '', ldh_ref: '250', pd_l1: '', ctdna: '' });
  const [sintomaSelecionado, setSintomaSelecionado] = useState<string | null>(null);
  const [painelIntensidadeAberto, setPainelIntensidadeAberto] = useState(false);
  const [registrosRecentes, setRegistrosRecentes] = useState<RegistroSintoma[]>([]);
  const [registroDestacadoId, setRegistroDestacadoId] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    Promise.all([getPatient(id), listPatientDocuments(id), getLatestBiomarkers(id)])
      .then(([patientData, documentData, biomarkerData]) => {
        setPaciente(patientData);
        setDocumentos(documentData);
        setBiomarkers(biomarkerData);
      })
      .catch((error) => setErro(error instanceof Error ? error.message : 'Paciente nao encontrado.'));
  }, [id]);

  const comparacaoExame = useMemo(() => {
    const doc = documentos.find((documento) => documento.id === documentoSelecionadoId) || documentos[0];
    if (!doc) return { documentoAnterior: null, linhas: [] };
    return compararDocumentoComAnterior(doc, documentos);
  }, [documentos, documentoSelecionadoId]);

  const saudeCalculada = useMemo(() => calcularSaudePaciente(biomarkers, documentos), [biomarkers, documentos]);

  const intensidadeOpcoes = useMemo(() => [1, 2, 3, 4, 5], []);

  const documentoParaSecoes = documentos.find((documento) => documento.id === documentoSelecionadoId) || documentos[0];
  const secoesDigitalizadas = secoesDoDocumento(documentoParaSecoes);

  async function anexarDocumento(file: File) {
    if (!id) return;
    setUploadStatus('Validando arquivo...');
    setErro('');
    try {
      const extracao = await processarDocumentoClinico(file, (progresso) => {
        setUploadStatus(progresso.mensagem);
      });
      if (!extracao.valido) {
        console.warn('[upload-paciente] Arquivo rejeitado', {
          fileName: file.name,
          mimeType: extracao.mimeType,
          extensao: extracao.extensao,
          motivo: extracao.motivo,
        });
        setErro(`${AVISO_ARQUIVO_INVALIDO}\n\nArquivo rejeitado: ${file.name}`);
        setUploadStatus('');
        return;
      }

      setUploadStatus(`${extracao.tipoExame} identificado. Salvando dados estruturados...`);
      const document = await uploadPatientDocument({
        patientId: id,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        contentBase64: await fileToBase64(file),
        documentType: extracao.documentType,
        processingStatus: 'processed',
        extractedText: extracao.extractedText,
        structuredData: extracao.structuredData,
        extractedBiomarkers: extracao.biomarcadores,
        criticalFindings: extracao.criticalFindings,
        clinicalSummary: extracao.clinicalSummary,
        ocrVersion: extracao.ocrVersion,
      });
      setDocumentos((atual) => [document, ...atual]);
      setDocumentoSelecionadoId(document.id);
      setUploadStatus('Documento anexado. Recalculando biomarcadores…');
      window.setTimeout(async () => {
        setBiomarkers(await getLatestBiomarkers(id));
        setUploadStatus('Documento anexado ao paciente.');
        window.setTimeout(() => setUploadStatus(''), 3000);
      }, 1200);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel anexar documento.');
      setUploadStatus('');
    }
  }

  async function salvarBiomarcadores() {
    if (!id) return;
    if (!biomarkerForm.neutrophils || !biomarkerForm.lymphocytes) {
      setErro('Informe neutrofilos e linfocitos para calcular NLR.');
      return;
    }
    setUploadStatus('Processando biomarcadores...');
    setErro('');
    try {
      await createClinicalExam(id, {
        neutrophils: Number(biomarkerForm.neutrophils),
        lymphocytes: Number(biomarkerForm.lymphocytes),
        ldh: biomarkerForm.ldh ? Number(biomarkerForm.ldh) : undefined,
        ldh_ref: biomarkerForm.ldh_ref ? Number(biomarkerForm.ldh_ref) : undefined,
        pd_l1: biomarkerForm.pd_l1 ? Number(biomarkerForm.pd_l1) : undefined,
        ctdna: biomarkerForm.ctdna ? Number(biomarkerForm.ctdna) : undefined,
      });
      window.setTimeout(async () => {
        setBiomarkers(await getLatestBiomarkers(id));
        setUploadStatus('Biomarcadores atualizados.');
        window.setTimeout(() => setUploadStatus(''), 2500);
      }, 900);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel salvar biomarcadores.');
      setUploadStatus('');
    }
  }

  function abrirPainelSintoma(nomeSintoma: string) {
    setSintomaSelecionado(nomeSintoma);
    setPainelIntensidadeAberto(true);
  }

  function registrarSintoma(intensidade: number) {
    if (!sintomaSelecionado) return;
    const agora = new Date();
    const horario = agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const novoRegistro: RegistroSintoma = {
      id: `${sintomaSelecionado}-${agora.getTime()}`,
      nome: sintomaSelecionado,
      intensidade,
      data: `Hoje ${horario}`,
      observacao: 'Registro rapido com escala CTCAE',
    };

    setRegistrosRecentes((estadoAtual) => [novoRegistro, ...estadoAtual].slice(0, 12));
    setRegistroDestacadoId(novoRegistro.id);
    setPainelIntensidadeAberto(false);
    setSintomaSelecionado(null);
    window.setTimeout(() => setRegistroDestacadoId(null), 1800);
  }

  if (erro && !paciente) {
    return <MainLayout withSidebar><div className="tela-carregamento">{erro}</div></MainLayout>;
  }

  if (!paciente) {
    return <MainLayout withSidebar><div className="tela-carregamento">Carregando paciente...</div></MainLayout>;
  }

  const documentoSelecionado = documentos.find((documento) => documento.id === documentoSelecionadoId) || documentos[0];
  const biomarcadoresExtraidos = documentoSelecionado?.extracted_biomarkers || [];
  const achadosExtraidos = documentoSelecionado?.critical_findings || [];
  const metricasBiomarcadores = saudeCalculada.metricas;

  return (
    <MainLayout withSidebar>
      <div className="pagina detalhe-paciente">
        <section className="heroi-paciente">
          <div className={`heroi-paciente__avatar heroi-paciente__avatar--${saudeCalculada.statusBadge === 'sem-dados' ? 'estavel' : saudeCalculada.statusBadge}`}>{paciente.nome.slice(0, 2)}</div>
          <div className="heroi-paciente__informacoes">
            <div className="barra-ferramentas">
              <h1>{paciente.nome}</h1>
              <StatusBadge status={saudeCalculada.statusBadge}>{saudeCalculada.rotulo}</StatusBadge>
            </div>
            <p>ID #{paciente.id} - {paciente.diagnostico} - Estágio {paciente.estagio} - {paciente.idade || 'idade não informada'}</p>
          </div>
          <div className="heroi-paciente__acoes">
            <Button variant="fantasma" onClick={() => setModalExame(true)}>Ver documentos</Button>
            <Button onClick={() => { iniciarSimulacao(paciente.id); navigate(`/pacientes/${paciente.id}/simulacao`); }}>Simular</Button>
            <Button onClick={() => navigate(`/pacientes/${paciente.id}/tomada-decisao`)}>Tomar decisao</Button>
          </div>
        </section>

        {erro ? <p className={erro.startsWith('⚠️') ? 'aviso-arquivo-invalido' : 'campo__erro'}>{erro}</p> : null}
        {uploadStatus ? <p className="opaco">{uploadStatus}</p> : null}

        <Tabs tabs={abas} active={aba} onChange={setAba} />

        {aba === 'dados' ? (
          <div className="grade-secoes">
            <Card className="coluna-7" title="Informacoes clinicas">
              <div className="lista-informacoes">
                <p><span>Nome completo</span><strong>{paciente.nomeCompleto}</strong></p>
                <p><span>Protocolo</span><strong>{paciente.protocolo}</strong></p>
                <p><span>PD-L1</span><strong>{paciente.pdL1}</strong></p>
                <p><span>ECOG</span><strong>{paciente.ecog}</strong></p>
                <p><span>Ultima consulta</span><strong>{paciente.ultimaConsulta}</strong></p>
              </div>
            </Card>
            <Card className="coluna-5" title="Alertas ativos do paciente">
              <div className="alerta-paciente"><strong>{saudeCalculada.resumo}</strong><span>Calculado a partir dos exames digitalizados e do motor NLR/SIRI/Z-Score</span></div>
            </Card>
            <Card className="coluna-7" title="Métricas atuais">
              {metricasBiomarcadores.length ? (
                <div className="grade-metricas">{metricasBiomarcadores.map((metric) => <MetricCard key={metric.nome} metric={metric} />)}</div>
              ) : (
                <p className="opaco">{saudeCalculada.status === 'sem-dados' ? 'Sem dados suficientes — faça upload de um hemograma ou laudo laboratorial.' : 'Aguardando processamento dos biomarcadores.'}</p>
              )}
            </Card>
            <Card className="coluna-5" title="Documentos recentes" actions={<Button variant="fantasma" onClick={() => setModalExame(true)}>Abrir galeria</Button>}>
              <div className="grade-exames">
                {documentos.map((documento) => {
                  const resumo = resumoDocumentoCard(documento);
                  return (
                    <button key={documento.id} type="button" onClick={() => { setDocumentoSelecionadoId(documento.id); setModalExame(true); }}>
                      <strong>{resumo.tipo || documento.file_name}</strong>
                      <span>{new Date(documento.uploaded_at).toLocaleDateString('pt-BR')} — {documento.file_name}</span>
                      <small>{resumo.biomarcadores || documento.clinical_summary || 'Sem valores extraídos'}</small>
                      {resumo.alertas > 0 ? <em className="documento-alerta">{resumo.alertas} alerta(s) clínico(s)</em> : null}
                    </button>
                  );
                })}
                {!documentos.length ? <p className="opaco">Nenhum documento anexado.</p> : null}
              </div>
            </Card>
          </div>
        ) : null}

        {aba === 'historico' ? <Card title="Linha do tempo clinica"><p className="opaco">Historico sera preenchido conforme exames e condutas forem registrados.</p></Card> : null}

        {aba === 'sintomas' ? (
          <div className="grade-secoes">
            <Card className="coluna-6" title="Sintomas de hoje">
              <div className="pilulas-sintoma">
                {sintomasDisponiveis.map((sintoma) => <button key={sintoma} type="button" className={sintomaSelecionado === sintoma ? 'esta-selecionado' : ''} onClick={() => abrirPainelSintoma(sintoma)}>{sintoma}</button>)}
              </div>
            </Card>
            <Card className="coluna-6" title="Registros recentes">
              <div className="lista-informacoes">
                {registrosRecentes.map((sintoma) => (
                  <p key={sintoma.id} className={registroDestacadoId === sintoma.id ? 'registro-destacado' : ''}><span>{sintoma.data} - {sintoma.nome}</span><strong>Grau {sintoma.intensidade}</strong></p>
                ))}
                {!registrosRecentes.length ? <p className="opaco">Nenhum sintoma registrado nesta sessao.</p> : null}
              </div>
            </Card>
          </div>
        ) : null}

        {aba === 'upload' ? (
          <div className="grade-secoes">
            <Card className="coluna-6" title={`Documento para ${paciente.nome}`}>
              <FileUpload title="Enviar DICOM, laudo ou exame complementar" onFileSelected={anexarDocumento} />
            </Card>
            <Card className="coluna-6" title="Biomarcadores e laboratorio">
              <div className="grade-formulario">
                <input aria-label="Neutrofilos" placeholder="Neutrofilos cel/uL" value={biomarkerForm.neutrophils} onChange={(event) => setBiomarkerForm((f) => ({ ...f, neutrophils: event.target.value }))} />
                <input aria-label="Linfocitos" placeholder="Linfocitos cel/uL" value={biomarkerForm.lymphocytes} onChange={(event) => setBiomarkerForm((f) => ({ ...f, lymphocytes: event.target.value }))} />
                <input aria-label="LDH" placeholder="LDH U/L" value={biomarkerForm.ldh} onChange={(event) => setBiomarkerForm((f) => ({ ...f, ldh: event.target.value }))} />
                <input aria-label="LDH referencia" placeholder="LDH ref" value={biomarkerForm.ldh_ref} onChange={(event) => setBiomarkerForm((f) => ({ ...f, ldh_ref: event.target.value }))} />
                <input aria-label="PD-L1" placeholder="PD-L1 %" value={biomarkerForm.pd_l1} onChange={(event) => setBiomarkerForm((f) => ({ ...f, pd_l1: event.target.value }))} />
                <input aria-label="ctDNA" placeholder="ctDNA" value={biomarkerForm.ctdna} onChange={(event) => setBiomarkerForm((f) => ({ ...f, ctdna: event.target.value }))} />
              </div>
              <div className="acoes-formulario"><Button type="button" onClick={salvarBiomarcadores}>Salvar biomarcadores</Button></div>
            </Card>
            <Card className="coluna-12" title="Destino dos dados">
              <div className="lista-informacoes">
                <p><span>Paciente</span><strong>{paciente.nomeCompleto}</strong></p>
                <p><span>ID do gemeo</span><strong>{paciente.id}</strong></p>
              </div>
            </Card>
          </div>
        ) : null}
      </div>

      <Modal open={modalExame} onClose={() => setModalExame(false)} title={`Documentos - ${paciente.nome}`} description={`ID #${paciente.id}`}>
        <div className="visualizador-exame">
          <div className="visualizador-exame__lista">
            {documentos.map((documento) => (
              <button
                key={documento.id}
                type="button"
                className={documentoSelecionado?.id === documento.id ? 'esta-selecionado' : ''}
                onClick={() => setDocumentoSelecionadoId(documento.id)}
              >
                {documento.file_name}
                <span>{new Date(documento.uploaded_at).toLocaleDateString('pt-BR')}</span>
                <small>{documento.processing_status === 'processed' ? 'Dados extraídos disponíveis' : 'Extração pendente'}</small>
              </button>
            ))}
            {!documentos.length ? <p className="opaco">Nenhum documento anexado.</p> : null}
          </div>
          {documentoSelecionado ? (
            <ClinicalDocumentViewerFromApi documento={documentoSelecionado}>
              <div className="documento-extraido__grade">
                <div>
                  <strong>OCR</strong>
                  <span>{documentoSelecionado.ocr_version || 'Não processado'}</span>
                </div>
                <div>
                  <strong>Biomarcadores</strong>
                  <span>{biomarcadoresExtraidos.length}</span>
                </div>
                <div>
                  <strong>Achados</strong>
                  <span>{achadosExtraidos.length}</span>
                </div>
              </div>
              <div className="documento-extraido__secao">
                <h4>Dados digitalizados</h4>
                <ClinicalExamSections
                  secoes={secoesDigitalizadas}
                  comparacoes={comparacaoExame.linhas}
                  documentoAnteriorNome={comparacaoExame.documentoAnterior?.file_name || null}
                />
                {!comparacaoExame.documentoAnterior && secoesDigitalizadas.length ? (
                  <p className="opaco documento-extraido__baseline">Primeiro exame deste tipo para o paciente — valores servirão de linha de base.</p>
                ) : null}
              </div>
              {achadosExtraidos.length ? (
                <div className="documento-extraido__secao">
                  <h4>Achados clínicos</h4>
                  <div className="documento-extraido__achados">
                    {achadosExtraidos.map((item, index) => (
                      <p key={`${String(item.descricao || item.description)}-${index}`}>{String(item.descricao || item.description || 'Achado sem descrição')}</p>
                    ))}
                  </div>
                </div>
              ) : null}
            </ClinicalDocumentViewerFromApi>
          ) : (
            <p className="opaco">Selecione um documento para ver o arquivo original e os dados extraídos.</p>
          )}
        </div>
      </Modal>

      <aside className={`painel-intensidade ${painelIntensidadeAberto ? 'esta-aberto' : ''}`} aria-hidden={!painelIntensidadeAberto}>
        <div className="painel-intensidade__cabecalho">
          <strong>Qual a intensidade desse sintoma?</strong>
          <button type="button" onClick={() => setPainelIntensidadeAberto(false)} aria-label="Fechar painel de intensidade">Fechar</button>
        </div>
        <p>{sintomaSelecionado ?? 'Selecione um sintoma'}</p>
        <div className="painel-intensidade__grade">
          {intensidadeOpcoes.map((grau) => <button key={grau} type="button" disabled={!sintomaSelecionado} onClick={() => registrarSintoma(grau)}>CTCAE {grau}</button>)}
        </div>
      </aside>
    </MainLayout>
  );
}
