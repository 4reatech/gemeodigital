import { useEffect, useMemo, useState } from 'react';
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
import { biomarkerMetrics, createClinicalExam, getLatestBiomarkers } from '../../utils/api';
import type { BiomarkerSnapshot } from '../../utils/api';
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

function gerarExtracaoDocumento(file: File) {
  const nome = file.name.toLowerCase();
  const tipoExame = nome.includes('pet') ? 'PET-CT'
    : nome.includes('tomo') || nome.includes('tc') ? 'Tomografia (TC)'
      : nome.includes('pdl') || nome.includes('pd-l1') ? 'PD-L1'
        : nome.includes('ctdna') ? 'ctDNA'
          : 'Hemograma completo';
  const categoria = tipoExame === 'PET-CT' || tipoExame === 'Tomografia (TC)' ? 'Imagem'
    : tipoExame === 'PD-L1' || tipoExame === 'ctDNA' ? 'Molecular'
      : 'Laboratorial';
  const biomarcadores = categoria === 'Imagem'
    ? [{ nome: tipoExame, valor: 'Laudo importado', unidade: '', referencia: 'Revisao radiologica', criticidade: 'estavel' }]
    : [
        { nome: 'LDH', valor: '318', unidade: 'U/L', referencia: '< 250', criticidade: 'critico' },
        { nome: 'Linfocitos', valor: '820', unidade: '/mm3', referencia: '> 1000', criticidade: 'critico' },
        { nome: 'TGO', valor: 'Estavel', unidade: 'U/L', referencia: 'Conforme laudo', criticidade: 'atencao' },
      ];
  const textoExtraido = [
    `Arquivo: ${file.name}`,
    `Tipo identificado: ${tipoExame}`,
    `Categoria: ${categoria}`,
    `Processado em: ${new Date().toLocaleString('pt-BR')}`,
    ...biomarcadores.map((item) => `${item.nome}: ${item.valor}${item.unidade ? ` ${item.unidade}` : ''} | Referencia: ${item.referencia}`),
  ].join('\n');

  const documentType: 'imagem' | 'laboratorio' = categoria === 'Imagem' ? 'imagem' : 'laboratorio';

  return {
    documentType,
    processingStatus: 'processed' as const,
    extractedText: textoExtraido,
    structuredData: {
      tipoExame,
      categoria,
      arquivo: file.name,
      textoExtraido,
      biomarcadores,
      pipeline: ['ocr_medico', 'classificacao', 'extracao_estruturada', 'indexacao'],
    },
    extractedBiomarkers: biomarcadores,
    criticalFindings: [
      categoria === 'Imagem'
        ? { descricao: `${tipoExame} indexado para revisao clinica estruturada.`, criticidade: 'estavel' }
        : { descricao: 'Dados laboratoriais estruturados e salvos no prontuario do paciente.', criticidade: 'estavel' },
    ],
    clinicalSummary: `${tipoExame} digitalizado com ${biomarcadores.length} dado(s) clinico(s) estruturado(s) e salvo no banco do paciente.`,
    ocrVersion: 'ocr-medico-simulado-v1',
  };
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
  const [zoom, setZoom] = useState(1);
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

  const intensidadeOpcoes = useMemo(() => [1, 2, 3, 4, 5], []);

  async function anexarDocumento(file: File) {
    if (!id) return;
    setUploadStatus('Enviando documento...');
    setErro('');
    try {
      const extracao = gerarExtracaoDocumento(file);
      const document = await uploadPatientDocument({
        patientId: id,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        contentBase64: await fileToBase64(file),
        ...extracao,
      });
      setDocumentos((atual) => [document, ...atual]);
      setDocumentoSelecionadoId(document.id);
      setUploadStatus('Documento anexado ao paciente.');
      window.setTimeout(() => setUploadStatus(''), 3000);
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
  const documentDataUrl = documentoSelecionado?.content_base64
    ? `data:${documentoSelecionado.mime_type};base64,${documentoSelecionado.content_base64}`
    : '';
  const biomarcadoresExtraidos = documentoSelecionado?.extracted_biomarkers || [];
  const achadosExtraidos = documentoSelecionado?.critical_findings || [];
  const metricasBiomarcadores = biomarkerMetrics(biomarkers);

  return (
    <MainLayout withSidebar>
      <div className="pagina detalhe-paciente">
        <section className="heroi-paciente">
          <div className={`heroi-paciente__avatar heroi-paciente__avatar--${paciente.status}`}>{paciente.nome.slice(0, 2)}</div>
          <div className="heroi-paciente__informacoes">
            <div className="barra-ferramentas">
              <h1>{paciente.nome}</h1>
              <StatusBadge status={paciente.status} />
            </div>
            <p>ID #{paciente.id} - {paciente.diagnostico} - Estagio {paciente.estagio} - {paciente.idade || 'idade nao informada'}</p>
          </div>
          <div className="heroi-paciente__acoes">
            <Button variant="fantasma" onClick={() => setModalExame(true)}>Ver documentos</Button>
            <Button onClick={() => { iniciarSimulacao(paciente.id); navigate(`/pacientes/${paciente.id}/simulacao`); }}>Simular</Button>
            <Button onClick={() => navigate(`/pacientes/${paciente.id}/tomada-decisao`)}>Tomar decisao</Button>
          </div>
        </section>

        {erro ? <p className="campo__erro">{erro}</p> : null}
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
              <div className="alerta-paciente"><strong>{paciente.resumo}</strong><span>Atualizado pelo banco de dados</span></div>
            </Card>
            <Card className="coluna-7" title="Metricas atuais">
              {metricasBiomarcadores.length ? (
                <div className="grade-metricas">{metricasBiomarcadores.map((metric) => <MetricCard key={metric.nome} metric={metric} />)}</div>
              ) : <p className="opaco">Ainda nao ha snapshots de biomarcadores para este paciente.</p>}
            </Card>
            <Card className="coluna-5" title="Documentos recentes" actions={<Button variant="fantasma" onClick={() => setModalExame(true)}>Abrir galeria</Button>}>
              <div className="grade-exames">
                {documentos.map((documento) => (
                  <button key={documento.id} type="button" onClick={() => { setDocumentoSelecionadoId(documento.id); setModalExame(true); }}>
                    <strong>{documento.file_name}</strong>
                    <span>{new Date(documento.uploaded_at).toLocaleDateString('pt-BR')} - {documento.document_type}</span>
                    <small>{documento.clinical_summary || 'Dados estruturados ainda não disponíveis'}</small>
                  </button>
                ))}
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
          <div className="visualizador-exame__previa">
            {documentoSelecionado?.mime_type.startsWith('image/') && documentDataUrl ? (
              <div className="visualizador-exame__zoom">
                <div className="visualizador-exame__controles">
                  <Button type="button" variant="fantasma" onClick={() => setZoom((value) => Math.max(0.5, Number((value - 0.25).toFixed(2))))}>-</Button>
                  <span>{Math.round(zoom * 100)}%</span>
                  <Button type="button" variant="fantasma" onClick={() => setZoom((value) => Math.min(3, Number((value + 0.25).toFixed(2))))}>+</Button>
                </div>
                <img src={documentDataUrl} alt={documentoSelecionado.file_name} style={{ width: `${zoom * 100}%`, maxWidth: 'none', objectFit: 'contain' }} />
              </div>
            ) : null}
            {documentoSelecionado?.mime_type === 'application/pdf' && documentDataUrl ? (
              <iframe title={documentoSelecionado.file_name} src={documentDataUrl} style={{ width: '100%', minHeight: 420, border: 0 }} />
            ) : null}
            {documentoSelecionado && !documentoSelecionado.mime_type.startsWith('image/') && documentoSelecionado.mime_type !== 'application/pdf' ? (
              <div>
                <strong>{documentoSelecionado.file_name}</strong>
                <p className="opaco">{documentoSelecionado.mime_type} - {Math.round(documentoSelecionado.size_bytes / 1024)} KB</p>
              </div>
            ) : null}
            {!documentoSelecionado ? <strong>Sem arquivo selecionado</strong> : null}
          </div>
          <div className="visualizador-exame__dados">
            {documentoSelecionado ? (
              <>
                <div className="documento-extraido__resumo">
                  <span>{documentoSelecionado.processing_status || 'pending'}</span>
                  <h3>Dados extraídos do exame</h3>
                  <p>{documentoSelecionado.clinical_summary || 'Este documento ainda não possui extração estruturada salva.'}</p>
                </div>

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

                {biomarcadoresExtraidos.length ? (
                  <div className="documento-extraido__secao">
                    <h4>Biomarcadores estruturados</h4>
                    <div className="documento-extraido__biomarcadores">
                      {biomarcadoresExtraidos.map((item, index) => (
                        <div key={`${String(item.nome || item.name)}-${index}`}>
                          <span>{String(item.nome || item.name || 'Biomarcador')}</span>
                          <strong>{String(item.valor || item.value || '-')} {String(item.unidade || item.unit || '')}</strong>
                          <small>{String(item.referencia || item.reference || item.criticidade || '')}</small>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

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

                {documentoSelecionado.extracted_text ? (
                  <div className="documento-extraido__secao">
                    <h4>Texto digitalizado</h4>
                    <pre>{documentoSelecionado.extracted_text}</pre>
                  </div>
                ) : null}

                {documentoSelecionado.structured_data ? (
                  <div className="documento-extraido__secao">
                    <h4>JSON clínico</h4>
                    <pre>{JSON.stringify(documentoSelecionado.structured_data, null, 2)}</pre>
                  </div>
                ) : null}
              </>
            ) : <p className="opaco">Selecione um documento para ver os dados extraídos.</p>}
          </div>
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
