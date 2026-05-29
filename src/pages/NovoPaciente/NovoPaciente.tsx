import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { FileUpload } from '../../components/FileUpload/FileUpload';
import { Input, Select } from '../../components/Input/Input';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { createPatient, uploadPatientDocument } from '../../utils/api';
import { AVISO_ARQUIVO_INVALIDO, processarDocumentoClinico, type ProcessamentoClinicoValido } from '../../utils/clinicalDocument';

function fileToBase64(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(new Error('Nao foi possivel ler o arquivo.'));
    reader.readAsDataURL(file);
  });
}

export function NovoPaciente() {
  const navigate = useNavigate();
  const [salvo, setSalvo] = useState(false);
  const [erro, setErro] = useState('');
  const [arquivo, setArquivo] = useState<File | null>(null);
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [idade, setIdade] = useState('');
  const [tipoCancer, setTipoCancer] = useState('');
  const [subtipo, setSubtipo] = useState('');
  const [estagio, setEstagio] = useState('');
  const [intencao, setIntencao] = useState('');
  const [modalidade, setModalidade] = useState('');
  const [linhaTratamento, setLinhaTratamento] = useState('');
  const [biomarcadores, setBiomarcadores] = useState('');
  const [admissao, setAdmissao] = useState('');
  const [statusProcessamento, setStatusProcessamento] = useState('');

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErro('');
    setSalvo(true);

    try {
      let extracaoArquivo: ProcessamentoClinicoValido | null = null;
      if (arquivo) {
        setStatusProcessamento('Validando arquivo…');
        const extracao = await processarDocumentoClinico(arquivo, (progresso) => {
          setStatusProcessamento(progresso.mensagem);
        });
        setStatusProcessamento('');
        if (!extracao.valido) {
          console.warn('[cadastro-paciente] Arquivo rejeitado', {
            fileName: arquivo.name,
            mimeType: extracao.mimeType,
            extensao: extracao.extensao,
            motivo: extracao.motivo,
          });
          setErro(`${AVISO_ARQUIVO_INVALIDO}\n\nArquivo rejeitado: ${arquivo.name}`);
          setSalvo(false);
          return;
        }
        extracaoArquivo = extracao;
      }

      const paciente = await createPatient({
        name: nome,
        birth_date: undefined,
        tumor_type: [tipoCancer, subtipo].filter(Boolean).join(' - '),
        treatment_line: [linhaTratamento, modalidade].filter(Boolean).join(' / ') || 'Nao definida',
        ecog: 0,
        demographics: {
          email,
          cpf,
          age: idade ? Number(idade) : undefined,
          stage: estagio,
          treatment_intent: intencao,
          biomarkers: biomarcadores,
          admission_date: admissao
        }
      });

      if (arquivo && extracaoArquivo) {
        await uploadPatientDocument({
          patientId: paciente.id,
          fileName: arquivo.name,
          mimeType: arquivo.type || 'application/octet-stream',
          sizeBytes: arquivo.size,
          contentBase64: await fileToBase64(arquivo),
          documentType: extracaoArquivo.documentType,
          notes: 'Documento anexado no cadastro do paciente',
          processingStatus: 'processed',
          extractedText: extracaoArquivo.extractedText,
          structuredData: extracaoArquivo.structuredData,
          extractedBiomarkers: extracaoArquivo.biomarcadores,
          criticalFindings: extracaoArquivo.criticalFindings,
          clinicalSummary: extracaoArquivo.clinicalSummary,
          ocrVersion: extracaoArquivo.ocrVersion,
        });
      }

      navigate(`/pacientes/${paciente.id}`);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel salvar o paciente.');
      setSalvo(false);
      setStatusProcessamento('');
    }
  }

  return (
    <MainLayout withSidebar>
      <form className="pagina" onSubmit={handleSubmit}>
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Cadastro clinico</p>
            <h1 className="pagina__titulo">Entrada de dados do paciente</h1>
            <p className="pagina__descricao">O paciente sera vinculado ao profissional logado.</p>
          </div>
          <Button type="submit" disabled={salvo}>{salvo ? 'Salvando...' : 'Salvar informacao'}</Button>
        </header>

        {erro ? <p className={erro.startsWith('⚠️') ? 'aviso-arquivo-invalido' : 'campo__erro'}>{erro}</p> : null}
        {statusProcessamento ? <p className="opaco">{statusProcessamento}</p> : null}

        <div className="grade-secoes">
          <Card className="coluna-7" title="Informacoes pessoais">
            <div className="grade-formulario">
              <Input label="Nome completo" placeholder="Victor Lima" value={nome} onChange={(event) => setNome(event.target.value)} required />
              <Input label="E-mail (opcional)" type="email" placeholder="vl@paciente.com" value={email} onChange={(event) => setEmail(event.target.value)} />
              <Input label="CPF (opcional)" placeholder="111.222.333-00" value={cpf} onChange={(event) => setCpf(event.target.value)} />
              <Input label="Idade" type="number" min={0} value={idade} onChange={(event) => setIdade(event.target.value)} />
              <Select label="Tipo de cancer" value={tipoCancer} onChange={(event) => setTipoCancer(event.target.value)} required>
                <option value="" disabled>Selecione</option>
                <option value="Cancer de pulmao">Cancer de pulmao</option>
                <option value="Melanoma">Melanoma</option>
                <option value="Carcinoma renal">Carcinoma renal</option>
                <option value="Cancer de mama">Cancer de mama</option>
                <option value="Cancer colorretal">Cancer colorretal</option>
                <option value="Cancer gastrico">Cancer gastrico</option>
                <option value="Cancer de pancreas">Cancer de pancreas</option>
                <option value="Cancer de prostata">Cancer de prostata</option>
                <option value="Cancer de bexiga">Cancer de bexiga</option>
                <option value="Cancer de cabeca e pescoco">Cancer de cabeca e pescoco</option>
                <option value="Carcinoma hepatocelular">Carcinoma hepatocelular</option>
                <option value="Colangiocarcinoma">Colangiocarcinoma</option>
                <option value="Tumor ginecologico">Tumor ginecologico</option>
                <option value="Sarcoma">Sarcoma</option>
                <option value="Tumor de sistema nervoso central">Tumor de sistema nervoso central</option>
                <option value="Linfoma">Linfoma</option>
                <option value="Mieloma multiplo">Mieloma multiplo</option>
                <option value="Leucemia">Leucemia</option>
                <option value="Outro tumor solido">Outro tumor solido</option>
              </Select>
              <Select label="Subtipo histologico / molecular" value={subtipo} onChange={(event) => setSubtipo(event.target.value)} required>
                <option value="" disabled>Selecione</option>
                <option value="CPNPC adenocarcinoma">CPNPC adenocarcinoma</option>
                <option value="CPNPC escamoso">CPNPC escamoso</option>
                <option value="Melanoma cutaneo">Melanoma cutaneo</option>
                <option value="Carcinoma renal celulas claras">Carcinoma renal celulas claras</option>
                <option value="Carcinoma urotelial">Carcinoma urotelial</option>
                <option value="Adenocarcinoma gastrico">Adenocarcinoma gastrico</option>
                <option value="Adenocarcinoma pancreatico">Adenocarcinoma pancreatico</option>
                <option value="Adenocarcinoma colorretal">Adenocarcinoma colorretal</option>
                <option value="Carcinoma hepatocelular">Carcinoma hepatocelular</option>
                <option value="Colangiocarcinoma intra-hepatico">Colangiocarcinoma intra-hepatico</option>
                <option value="Carcinoma de celulas escamosas">Carcinoma de celulas escamosas</option>
                <option value="Adenocarcinoma de prostata">Adenocarcinoma de prostata</option>
                <option value="Triplo negativo">Mama triplo negativo</option>
                <option value="HER2 positivo">Mama HER2 positivo</option>
                <option value="Luminal HR positivo">Mama luminal HR positivo</option>
                <option value="MSI-H/dMMR">MSI-H / dMMR</option>
                <option value="Linfoma Hodgkin">Linfoma Hodgkin</option>
                <option value="Linfoma nao Hodgkin">Linfoma nao Hodgkin</option>
                <option value="Nao definido">Nao definido</option>
              </Select>
              <Select label="Estagio clinico" value={estagio} onChange={(event) => setEstagio(event.target.value)} required>
                <option value="">Selecione</option>
                <option>I</option><option>II</option><option>III</option><option>III-A</option><option>III-B</option><option>IV</option><option>IV oligometastatico</option>
              </Select>
              <Select label="Intencao terapeutica" value={intencao} onChange={(event) => setIntencao(event.target.value)} required>
                <option value="" disabled>Selecione</option>
                <option>Neoadjuvante</option>
                <option>Adjuvante</option>
                <option>Curativa</option>
                <option>Controle de doenca</option>
                <option>Paliativa</option>
              </Select>
              <Select label="Modalidade principal" value={modalidade} onChange={(event) => setModalidade(event.target.value)} required>
                <option value="" disabled>Selecione</option>
                <option>Imunoterapia anti-PD-1/PD-L1</option>
                <option>Imunoterapia anti-CTLA-4</option>
                <option>Imunoterapia combinada anti-PD-1 + anti-CTLA-4</option>
                <option>Quimioterapia</option>
                <option>Terapia alvo</option>
                <option>Hormonioterapia</option>
                <option>Anticorpo monoclonal</option>
                <option>ADC - anticorpo droga conjugado</option>
                <option>Inibidor PARP</option>
                <option>Inibidor tirosina quinase</option>
                <option>Radioterapia</option>
                <option>Terapia combinada</option>
                <option>Transplante / terapia celular</option>
                <option>Observacao ativa</option>
              </Select>
              <Select label="Linha de tratamento" value={linhaTratamento} onChange={(event) => setLinhaTratamento(event.target.value)} required>
                <option value="" disabled>Selecione</option>
                <option>1L</option>
                <option>2L</option>
                <option>3L+</option>
                <option>Recidiva pos-adjuvancia</option>
                <option>Ensaio clinico</option>
              </Select>
              <Input label="Biomarcadores relevantes" placeholder="PD-L1 50%, EGFR-, ALK-, MSI-H..." value={biomarcadores} onChange={(event) => setBiomarcadores(event.target.value)} />
              <Input label="Data de admissao" type="date" value={admissao} onChange={(event) => setAdmissao(event.target.value)} />
            </div>
          </Card>

          <Card className="coluna-5" title="Anexar documentos" subtitle="O arquivo sera salvo no banco e vinculado ao paciente">
            <FileUpload title={arquivo ? arquivo.name : 'Arraste exames ou documentos para ca'} onFileSelected={setArquivo} />
          </Card>
        </div>
      </form>
    </MainLayout>
  );
}
