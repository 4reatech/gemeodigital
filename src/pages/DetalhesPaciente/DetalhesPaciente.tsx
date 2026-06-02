import { useEffect, useMemo, useState } from 'react';
import { ClinicalExamSections } from '../../components/ClinicalExamSections/ClinicalExamSections';
import { ClinicalDocumentViewerFromApi } from '../../components/ClinicalDocumentViewer/ClinicalDocumentViewer';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { FileUpload } from '../../components/FileUpload/FileUpload';
import { ClinicalValueReview } from '../../components/ClinicalValueReview/ClinicalValueReview';
import { MetricCard } from '../../components/MetricCard/MetricCard';
import { Modal } from '../../components/Modal/Modal';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { Tabs } from '../../components/Tabs/Tabs';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { useSessaoSimulacao } from '../../contexts/SessaoSimulacaoContext';
import type { DocumentoPacienteApi } from '../../utils/api';
import { getPatient, listPatientDocuments, uploadPatientDocument } from '../../utils/api';
import { getLatestBiomarkers } from '../../utils/api';
import type { BiomarkerSnapshot } from '../../utils/api';
import { AVISO_ARQUIVO_INVALIDO, processarDocumentoClinico } from '../../utils/clinicalDocument';
import type { ProcessamentoClinicoValido } from '../../utils/clinicalDocument';
import {
  aplicarRevisaoAoProcessamento,
  criarItensRevisaoDeProcessamento,
  itemRequerAtencao,
  type ItemRevisaoClinica,
} from '../../utils/clinicalReview';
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

type TipoEntradaManual = 'hemograma' | 'bioquimica' | 'marcadores' | 'moleculares' | 'outros';

type CampoManual = {
  key: string;
  nome: string;
  unidade: string;
  tipoValor?: 'absoluto' | 'percentual' | 'texto';
  secao: string;
};

type ValorManual = {
  valor: string;
  unidade: string;
  referenciaMin: string;
  referenciaMax: string;
};

const secoesEntradaManual: Record<TipoEntradaManual, { titulo: string; campos: CampoManual[] }> = {
  hemograma: {
    titulo: 'Hemograma',
    campos: [
      { key: 'hemoglobina', nome: 'Hemoglobina', unidade: 'g/dL', secao: 'Hemograma' },
      { key: 'leucocitos', nome: 'Leucócitos', unidade: '/mm3', secao: 'Hemograma' },
      { key: 'neutrofilos_abs', nome: 'Neutrófilos (absoluto)', unidade: '/mm3', tipoValor: 'absoluto', secao: 'Hemograma' },
      { key: 'neutrofilos_pct', nome: 'Neutrófilos (%)', unidade: '%', tipoValor: 'percentual', secao: 'Hemograma' },
      { key: 'linfocitos_abs', nome: 'Linfócitos (absoluto)', unidade: '/mm3', tipoValor: 'absoluto', secao: 'Hemograma' },
      { key: 'linfocitos_pct', nome: 'Linfócitos (%)', unidade: '%', tipoValor: 'percentual', secao: 'Hemograma' },
      { key: 'plaquetas', nome: 'Plaquetas', unidade: '/mm3', secao: 'Hemograma' },
    ],
  },
  bioquimica: {
    titulo: 'Bioquímica',
    campos: [
      { key: 'ldh', nome: 'LDH', unidade: 'U/L', secao: 'Bioquímica' },
      { key: 'pcr', nome: 'PCR', unidade: 'mg/L', secao: 'Bioquímica' },
      { key: 'albumina', nome: 'Albumina', unidade: 'g/dL', secao: 'Bioquímica' },
      { key: 'ast', nome: 'TGO (AST)', unidade: 'U/L', secao: 'Bioquímica' },
      { key: 'alt', nome: 'TGP (ALT)', unidade: 'U/L', secao: 'Bioquímica' },
      { key: 'bilirrubina', nome: 'Bilirrubina total', unidade: 'mg/dL', secao: 'Bioquímica' },
      { key: 'creatinina', nome: 'Creatinina', unidade: 'mg/dL', secao: 'Bioquímica' },
      { key: 'ureia', nome: 'Ureia', unidade: 'mg/dL', secao: 'Bioquímica' },
    ],
  },
  marcadores: {
    titulo: 'Marcadores tumorais',
    campos: [
      { key: 'cea', nome: 'CEA', unidade: 'ng/mL', secao: 'Marcadores tumorais' },
      { key: 'ca125', nome: 'CA-125', unidade: 'U/mL', secao: 'Marcadores tumorais' },
      { key: 'ca199', nome: 'CA19-9', unidade: 'U/mL', secao: 'Marcadores tumorais' },
      { key: 'afp', nome: 'AFP', unidade: 'ng/mL', secao: 'Marcadores tumorais' },
      { key: 'psa', nome: 'PSA', unidade: 'ng/mL', secao: 'Marcadores tumorais' },
      { key: 'beta_hcg', nome: 'beta-HCG', unidade: 'mUI/mL', secao: 'Marcadores tumorais' },
    ],
  },
  moleculares: {
    titulo: 'Dados moleculares',
    campos: [
      { key: 'pd_l1', nome: 'PD-L1', unidade: '%', tipoValor: 'percentual', secao: 'Dados moleculares' },
      { key: 'tmb', nome: 'TMB', unidade: 'mut/Mb', secao: 'Dados moleculares' },
      { key: 'ctdna', nome: 'ctDNA', unidade: '', secao: 'Dados moleculares' },
      { key: 'msi', nome: 'MSI', unidade: '', tipoValor: 'texto', secao: 'Dados moleculares' },
      { key: 'egfr', nome: 'EGFR', unidade: '', tipoValor: 'texto', secao: 'Dados moleculares' },
      { key: 'alk', nome: 'ALK', unidade: '', tipoValor: 'texto', secao: 'Dados moleculares' },
      { key: 'ros1', nome: 'ROS1', unidade: '', tipoValor: 'texto', secao: 'Dados moleculares' },
      { key: 'kras', nome: 'KRAS', unidade: '', tipoValor: 'texto', secao: 'Dados moleculares' },
      { key: 'braf', nome: 'BRAF', unidade: '', tipoValor: 'texto', secao: 'Dados moleculares' },
    ],
  },
  outros: {
    titulo: 'Campo livre',
    campos: [
      { key: 'outro', nome: 'Valor não listado', unidade: '', secao: 'Campo livre' },
    ],
  },
};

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

function textoParaBase64(texto: string) {
  return btoa(unescape(encodeURIComponent(texto)));
}

function referenciaTexto(valor: ValorManual) {
  if (valor.referenciaMin && valor.referenciaMax) return `${valor.referenciaMin} - ${valor.referenciaMax}`;
  if (valor.referenciaMin) return `> ${valor.referenciaMin}`;
  if (valor.referenciaMax) return `< ${valor.referenciaMax}`;
  return 'Conforme laboratório';
}

function tipoDocumentoManual(tipo: TipoEntradaManual): 'laboratorio' | 'laudo' {
  return tipo === 'moleculares' ? 'laudo' : 'laboratorio';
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
  const [revisaoDocumento, setRevisaoDocumento] = useState<{
    file: File;
    extracao: ProcessamentoClinicoValido;
    itens: ItemRevisaoClinica[];
    previewUrl: string;
  } | null>(null);
  const [revisaoManual, setRevisaoManual] = useState<{
    processamento: ProcessamentoClinicoValido;
    itens: ItemRevisaoClinica[];
  } | null>(null);
  const [tipoEntradaManual, setTipoEntradaManual] = useState<TipoEntradaManual>('hemograma');
  const [metadadosManual, setMetadadosManual] = useState({
    dataColeta: '',
    laboratorio: '',
    numeroLaudo: '',
    medicoSolicitante: '',
    observacoes: '',
  });
  const [valoresManuais, setValoresManuais] = useState<Record<string, ValorManual>>({});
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

  useEffect(() => {
    return () => {
      if (revisaoDocumento?.previewUrl) URL.revokeObjectURL(revisaoDocumento.previewUrl);
    };
  }, [revisaoDocumento?.previewUrl]);

  const comparacaoExame = useMemo(() => {
    const doc = documentos.find((documento) => documento.id === documentoSelecionadoId) || documentos[0];
    if (!doc) return { documentoAnterior: null, linhas: [] };
    return compararDocumentoComAnterior(doc, documentos);
  }, [documentos, documentoSelecionadoId]);

  const saudeCalculada = useMemo(() => calcularSaudePaciente(biomarkers, documentos), [biomarkers, documentos]);

  const intensidadeOpcoes = useMemo(() => [1, 2, 3, 4, 5], []);

  const documentoParaSecoes = documentos.find((documento) => documento.id === documentoSelecionadoId) || documentos[0];
  const secoesDigitalizadas = secoesDoDocumento(documentoParaSecoes);
  async function anexarDocumentoComRevisao(file: File) {
    if (!id) return;
    setUploadStatus('Validando arquivo...');
    setErro('');
    try {
      const extracao = await processarDocumentoClinico(file, (progresso) => {
        setUploadStatus(progresso.mensagem);
      });
      if (!extracao.valido) {
        setErro(`${AVISO_ARQUIVO_INVALIDO}\n\nArquivo rejeitado: ${file.name}`);
        setUploadStatus('');
        return;
      }

      if (revisaoDocumento?.previewUrl) URL.revokeObjectURL(revisaoDocumento.previewUrl);
      setRevisaoDocumento({ file, extracao, itens: criarItensRevisaoDeProcessamento(extracao), previewUrl: URL.createObjectURL(file) });
      setUploadStatus(`${extracao.tipoExame} identificado. Revise os valores antes de salvar.`);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel anexar documento.');
      setUploadStatus('');
    }
  }

  async function salvarDocumentoRevisado(itens: ItemRevisaoClinica[]) {
    if (!id || !revisaoDocumento) return;
    setUploadStatus('Salvando valores confirmados...');
    setErro('');
    try {
      const extracaoRevisada = aplicarRevisaoAoProcessamento(revisaoDocumento.extracao, itens, 'ia_revisada');
      const document = await uploadPatientDocument({
        patientId: id,
        fileName: revisaoDocumento.file.name,
        mimeType: revisaoDocumento.file.type || 'application/octet-stream',
        sizeBytes: revisaoDocumento.file.size,
        contentBase64: await fileToBase64(revisaoDocumento.file),
        documentType: extracaoRevisada.documentType,
        processingStatus: 'processed',
        extractedText: extracaoRevisada.extractedText,
        structuredData: extracaoRevisada.structuredData,
        extractedBiomarkers: extracaoRevisada.biomarcadores,
        criticalFindings: extracaoRevisada.criticalFindings,
        clinicalSummary: extracaoRevisada.clinicalSummary,
        ocrVersion: extracaoRevisada.ocrVersion,
      });
      setDocumentos((atual) => [document, ...atual]);
      setDocumentoSelecionadoId(document.id);
      URL.revokeObjectURL(revisaoDocumento.previewUrl);
      setRevisaoDocumento(null);
      window.setTimeout(async () => {
        setBiomarkers(await getLatestBiomarkers(id));
        setUploadStatus('Documento salvo após revisão clínica.');
        window.setTimeout(() => setUploadStatus(''), 3000);
      }, 1200);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel salvar o documento revisado.');
      setUploadStatus('');
    }
  }

  function atualizarValorManual(key: string, campo: keyof ValorManual, valor: string) {
    setValoresManuais((atuais) => {
      const config = secoesEntradaManual[tipoEntradaManual].campos.find((item) => item.key === key);
      const atual = atuais[key] || { valor: '', unidade: config?.unidade || '', referenciaMin: '', referenciaMax: '' };
      return { ...atuais, [key]: { ...atual, [campo]: valor } };
    });
  }

  function itensManuaisPreenchidos(): ItemRevisaoClinica[] {
    return secoesEntradaManual[tipoEntradaManual].campos.flatMap((campo) => {
      const valor = valoresManuais[campo.key] || { valor: '', unidade: campo.unidade, referenciaMin: '', referenciaMax: '' };
      if (!String(valor.valor).trim()) return [];
      const referencia = referenciaTexto(valor);
      return [{
        id: `manual-${campo.key}`,
        nome: campo.nome,
        valorOriginal: valor.valor,
        valorConfirmado: valor.valor,
        unidade: valor.unidade || campo.unidade,
        referencia,
        referencia_min: valor.referenciaMin ? Number(valor.referenciaMin.replace(',', '.')) : undefined,
        referencia_max: valor.referenciaMax ? Number(valor.referenciaMax.replace(',', '.')) : undefined,
        origem: 'digitado_manual',
        trechoOriginal: `Valor digitado manualmente em ${campo.secao}. Referência: ${referencia}.`,
        tipoValor: campo.tipoValor || (campo.unidade === '%' ? 'percentual' : 'absoluto'),
        exame_codigo: tipoEntradaManual,
        exame_nome: secoesEntradaManual[tipoEntradaManual].titulo,
        secao_categoria: campo.secao,
      } satisfies ItemRevisaoClinica];
    });
  }

  function prepararRevisaoManual() {
    const itens = itensManuaisPreenchidos();
    if (!id || !itens.length) {
      setErro('Informe ao menos um valor clínico antes de revisar.');
      return;
    }

    const resumoManual = [
      `Exame manual: ${secoesEntradaManual[tipoEntradaManual].titulo}`,
      `Data de coleta: ${metadadosManual.dataColeta || 'não informada'}`,
      `Laboratório: ${metadadosManual.laboratorio || 'não informado'}`,
      `Laudo: ${metadadosManual.numeroLaudo || 'não informado'}`,
      `Médico solicitante: ${metadadosManual.medicoSolicitante || 'não informado'}`,
      metadadosManual.observacoes ? `Observações: ${metadadosManual.observacoes}` : '',
      ...itens.map((item) => `${item.nome}: ${item.valorConfirmado} ${item.unidade} (${item.referencia})`),
    ].filter(Boolean).join('\n');

    const processamento: ProcessamentoClinicoValido = {
      valido: true,
      tipoExame: secoesEntradaManual[tipoEntradaManual].titulo,
      categoria: tipoEntradaManual === 'moleculares' ? 'Moleculares' : 'Laboratoriais',
      documentType: tipoDocumentoManual(tipoEntradaManual),
      extractedText: resumoManual,
      structuredData: {
        tipo_exame: secoesEntradaManual[tipoEntradaManual].titulo,
        tipoExame: secoesEntradaManual[tipoEntradaManual].titulo,
        categoria: tipoEntradaManual === 'moleculares' ? 'Molecular' : 'Laboratorial',
        data_coleta: metadadosManual.dataColeta || null,
        laboratorio: metadadosManual.laboratorio || null,
        numero_laudo: metadadosManual.numeroLaudo || null,
        medico_solicitante: metadadosManual.medicoSolicitante || null,
        observacoes_clinicas: metadadosManual.observacoes || null,
        entrada_manual: true,
      },
      biomarcadores: [],
      secoesDigitalizadas: [{
        codigo: tipoEntradaManual,
        nome: secoesEntradaManual[tipoEntradaManual].titulo,
        categoria: tipoEntradaManual === 'moleculares' ? 'Molecular' : 'Laboratorial',
        detectado: true,
        itens: itens.map((item) => ({
          nome: item.nome,
          valor: item.valorConfirmado,
          unidade: item.unidade,
          referencia: item.referencia,
          status: itemRequerAtencao(item) ? 'FORA_DA_FAIXA' : 'CONFIRMADO',
          critico: itemRequerAtencao(item),
        })),
      }],
      criticalFindings: [],
      clinicalSummary: `${secoesEntradaManual[tipoEntradaManual].titulo} preenchido manualmente e aguardando confirmação clínica.`,
      ocrVersion: 'entrada-manual-v1',
      sinaisValidacao: ['entrada manual confirmada por operador clínico'],
    };

    setRevisaoManual({ processamento, itens });
    setErro('');
    setUploadStatus('Revise a entrada manual antes de salvar.');
  }

  async function salvarEntradaManualRevisada(itens: ItemRevisaoClinica[]) {
    if (!id || !revisaoManual) return;
    setUploadStatus('Salvando entrada manual confirmada...');
    setErro('');
    try {
      const revisado = aplicarRevisaoAoProcessamento(revisaoManual.processamento, itens, 'entrada_manual');
      const nomeArquivo = `entrada-manual-${tipoEntradaManual}-${new Date().toISOString().slice(0, 10)}.json`;
      const document = await uploadPatientDocument({
        patientId: id,
        fileName: nomeArquivo,
        mimeType: 'application/json',
        sizeBytes: revisado.extractedText.length,
        contentBase64: textoParaBase64(JSON.stringify(revisado.structuredData)),
        documentType: revisado.documentType,
        notes: metadadosManual.observacoes || 'Entrada manual de exame',
        processingStatus: 'processed',
        extractedText: revisado.extractedText,
        structuredData: revisado.structuredData,
        extractedBiomarkers: revisado.biomarcadores,
        criticalFindings: revisado.criticalFindings,
        clinicalSummary: revisado.clinicalSummary,
        ocrVersion: revisado.ocrVersion,
      });
      setDocumentos((atual) => [document, ...atual]);
      setDocumentoSelecionadoId(document.id);
      setRevisaoManual(null);
      setValoresManuais({});
      window.setTimeout(async () => {
        setBiomarkers(await getLatestBiomarkers(id));
        setUploadStatus('Entrada manual salva e enviada ao pipeline clínico.');
        window.setTimeout(() => setUploadStatus(''), 3000);
      }, 1200);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel salvar a entrada manual.');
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
  const secaoManualAtual = secoesEntradaManual[tipoEntradaManual];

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
              <FileUpload title="Enviar DICOM, laudo ou exame complementar" onFileSelected={anexarDocumentoComRevisao} />
            </Card>
            <Card className="coluna-6" title="Entrada manual de exame">
              <div className="entrada-manual">
                <label>
                  Tipo de exame
                  <select value={tipoEntradaManual} onChange={(event) => setTipoEntradaManual(event.target.value as TipoEntradaManual)}>
                    <option value="hemograma">Hemograma</option>
                    <option value="bioquimica">Bioquímica</option>
                    <option value="marcadores">Marcadores tumorais</option>
                    <option value="moleculares">Dados moleculares</option>
                    <option value="outros">Valor não listado</option>
                  </select>
                </label>
                <div className="entrada-manual__metadados">
                  <input aria-label="Data de coleta" type="date" value={metadadosManual.dataColeta} onChange={(event) => setMetadadosManual((m) => ({ ...m, dataColeta: event.target.value }))} />
                  <input aria-label="Laboratório de origem" placeholder="Laboratório de origem" value={metadadosManual.laboratorio} onChange={(event) => setMetadadosManual((m) => ({ ...m, laboratorio: event.target.value }))} />
                  <input aria-label="Número do laudo" placeholder="Número do laudo" value={metadadosManual.numeroLaudo} onChange={(event) => setMetadadosManual((m) => ({ ...m, numeroLaudo: event.target.value }))} />
                  <input aria-label="Médico solicitante" placeholder="Médico solicitante" value={metadadosManual.medicoSolicitante} onChange={(event) => setMetadadosManual((m) => ({ ...m, medicoSolicitante: event.target.value }))} />
                </div>
                <section className="entrada-manual__secao">
                  <header>
                    <h3>{secaoManualAtual.titulo}</h3>
                    <span>Preencha apenas os campos presentes no laudo</span>
                  </header>
                  <div className="entrada-manual__campos">
                    {secaoManualAtual.campos.map((campo) => {
                      const valor = valoresManuais[campo.key] || { valor: '', unidade: campo.unidade, referenciaMin: '', referenciaMax: '' };
                      return (
                        <div key={campo.key} className="entrada-manual__campo">
                          <strong>{campo.nome}</strong>
                          <input aria-label={`${campo.nome} valor`} placeholder="Valor" value={valor.valor} onChange={(event) => atualizarValorManual(campo.key, 'valor', event.target.value)} />
                          <input aria-label={`${campo.nome} unidade`} placeholder="Unidade" value={valor.unidade} onChange={(event) => atualizarValorManual(campo.key, 'unidade', event.target.value)} />
                          <input aria-label={`${campo.nome} referência mínima`} placeholder="Ref. mín." value={valor.referenciaMin} onChange={(event) => atualizarValorManual(campo.key, 'referenciaMin', event.target.value)} />
                          <input aria-label={`${campo.nome} referência máxima`} placeholder="Ref. máx." value={valor.referenciaMax} onChange={(event) => atualizarValorManual(campo.key, 'referenciaMax', event.target.value)} />
                        </div>
                      );
                    })}
                  </div>
                </section>
                <textarea aria-label="Observações clínicas" placeholder="Observações clínicas ou impressão diagnóstica" value={metadadosManual.observacoes} onChange={(event) => setMetadadosManual((m) => ({ ...m, observacoes: event.target.value }))} />
              </div>
              <div className="acoes-formulario"><Button type="button" onClick={prepararRevisaoManual}>Revisar antes de salvar</Button></div>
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

      <Modal
        open={Boolean(revisaoDocumento)}
        onClose={() => {
          if (revisaoDocumento?.previewUrl) URL.revokeObjectURL(revisaoDocumento.previewUrl);
          setRevisaoDocumento(null);
        }}
        title="Revisão obrigatória do documento"
        description="Compare o arquivo original com os dados editáveis antes de salvar no prontuário."
      >
        {revisaoDocumento ? (
          <ClinicalValueReview
            title={`Revisar ${revisaoDocumento.extracao.tipoExame}`}
            description="Confira os valores lidos pela IA antes de anexar ao paciente. Valores fora da faixa fisiológica ficam destacados."
            items={revisaoDocumento.itens}
            originalText={revisaoDocumento.extracao.extractedText}
            documentPreview={{
              fileName: revisaoDocumento.file.name,
              mimeType: revisaoDocumento.file.type || 'application/octet-stream',
              previewUrl: revisaoDocumento.previewUrl,
              sizeBytes: revisaoDocumento.file.size,
            }}
            onCancel={() => {
              URL.revokeObjectURL(revisaoDocumento.previewUrl);
              setRevisaoDocumento(null);
            }}
            onConfirm={salvarDocumentoRevisado}
          />
        ) : null}
      </Modal>

      <Modal
        open={Boolean(revisaoManual)}
        onClose={() => setRevisaoManual(null)}
        title="Revisão da entrada manual"
        description="Confirme os dados digitados antes que eles alimentem biomarcadores, risco clínico e alertas."
      >
        {revisaoManual ? (
          <ClinicalValueReview
            title={`Revisar ${revisaoManual.processamento.tipoExame}`}
            description="Revise os dados digitados no resumo ao lado antes do salvamento."
            items={revisaoManual.itens}
            originalText={revisaoManual.processamento.extractedText}
            confirmLabel="Confirmar e salvar exame manual"
            onCancel={() => setRevisaoManual(null)}
            onConfirm={salvarEntradaManualRevisada}
          />
        ) : null}
      </Modal>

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
