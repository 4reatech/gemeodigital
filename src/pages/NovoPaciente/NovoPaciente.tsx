import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { FileUpload } from '../../components/FileUpload/FileUpload';
import { Input, Select } from '../../components/Input/Input';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { CATALOGO_TIPOS_CANCER, perfilPorTipoCancer } from '../../data/cancerTypeCatalog';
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
  const [biomarcadoresSelecionados, setBiomarcadoresSelecionados] = useState<string[]>([]);
  const [admissao, setAdmissao] = useState('');
  const [statusProcessamento, setStatusProcessamento] = useState('');

  const perfil = useMemo(() => (tipoCancer ? perfilPorTipoCancer(tipoCancer) : null), [tipoCancer]);

  useEffect(() => {
    if (!perfil) return;
    setSubtipo('');
    setBiomarcadoresSelecionados([]);
    if (perfil.estagiosSugeridos.length === 1) setEstagio(perfil.estagiosSugeridos[0]);
    if (perfil.intencoesSugeridas.length === 1) setIntencao(perfil.intencoesSugeridas[0]);
    if (perfil.modalidadesSugeridas.length === 1) setModalidade(perfil.modalidadesSugeridas[0]);
  }, [perfil?.id]);

  function alternarBiomarcador(nome: string) {
    setBiomarcadoresSelecionados((atuais) =>
      atuais.includes(nome) ? atuais.filter((item) => item !== nome) : [...atuais, nome],
    );
  }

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
          biomarkers: biomarcadoresSelecionados.join(', '),
          biomarkers_selected: biomarcadoresSelecionados,
          cancer_type_id: perfil?.id,
          admission_date: admissao,
        },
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
            <p className="pagina__rotulo-superior">Cadastro clínico</p>
            <h1 className="pagina__titulo">Entrada de dados do paciente</h1>
            <p className="pagina__descricao">Campos adaptados automaticamente ao tipo de câncer selecionado.</p>
          </div>
          <Button type="submit" disabled={salvo}>{salvo ? 'Salvando...' : 'Salvar informação'}</Button>
        </header>

        {erro ? <p className={erro.startsWith('⚠️') ? 'aviso-arquivo-invalido' : 'campo__erro'}>{erro}</p> : null}
        {statusProcessamento ? <p className="opaco">{statusProcessamento}</p> : null}

        <div className="grade-secoes">
          <Card className="coluna-7" title="Informações pessoais">
            <div className="grade-formulario">
              <Input label="Nome completo" placeholder="Victor Lima" value={nome} onChange={(event) => setNome(event.target.value)} required />
              <Input label="E-mail (opcional)" type="email" placeholder="vl@paciente.com" value={email} onChange={(event) => setEmail(event.target.value)} />
              <Input label="CPF (opcional)" placeholder="111.222.333-00" value={cpf} onChange={(event) => setCpf(event.target.value)} />
              <Input label="Idade" type="number" min={0} value={idade} onChange={(event) => setIdade(event.target.value)} />

              <Select label="Tipo de câncer" value={tipoCancer} onChange={(event) => setTipoCancer(event.target.value)} required>
                <option value="" disabled>Selecione</option>
                {CATALOGO_TIPOS_CANCER.filter((p) => p.id !== 'default').map((perfilItem) => (
                  <option key={perfilItem.id} value={perfilItem.label}>{perfilItem.label}</option>
                ))}
                <option value="Outro tumor sólido">Outro tumor sólido</option>
              </Select>

              <Select label="Subtipo histológico / molecular" value={subtipo} onChange={(event) => setSubtipo(event.target.value)} required disabled={!tipoCancer}>
                <option value="" disabled>{tipoCancer ? 'Selecione o subtipo' : 'Selecione o tipo de câncer primeiro'}</option>
                {(perfil?.subtipos || []).map((item) => <option key={item} value={item}>{item}</option>)}
              </Select>

              <Select label="Estágio clínico" value={estagio} onChange={(event) => setEstagio(event.target.value)} required>
                <option value="">Selecione</option>
                {(perfil?.estagiosSugeridos || ['I', 'II', 'III', 'III-A', 'III-B', 'IV']).map((item) => <option key={item} value={item}>{item}</option>)}
              </Select>

              <Select label="Intenção terapêutica" value={intencao} onChange={(event) => setIntencao(event.target.value)} required>
                <option value="" disabled>Selecione</option>
                {(perfil?.intencoesSugeridas || ['Neoadjuvante', 'Adjuvante', 'Curativa', 'Controle de doença', 'Paliativa']).map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </Select>

              <Select label="Modalidade principal" value={modalidade} onChange={(event) => setModalidade(event.target.value)} required>
                <option value="" disabled>Selecione</option>
                {(perfil?.modalidadesSugeridas || []).map((item) => <option key={item} value={item}>{item}</option>)}
              </Select>

              <Select label="Linha de tratamento" value={linhaTratamento} onChange={(event) => setLinhaTratamento(event.target.value)} required>
                <option value="" disabled>Selecione</option>
                <option>1L</option>
                <option>2L</option>
                <option>3L+</option>
                <option>Recidiva pós-adjuvância</option>
                <option>Ensaio clínico</option>
              </Select>

              <Input label="Data de admissão" type="date" value={admissao} onChange={(event) => setAdmissao(event.target.value)} />
            </div>
          </Card>

          <Card className="coluna-5" title="Biomarcadores relevantes" subtitle={tipoCancer ? `Opções para ${tipoCancer}` : 'Selecione o tipo de câncer'}>
            <div className="biomarcadores-selecao">
              {(perfil?.biomarcadores || []).map((bio) => (
                <label key={bio} className={biomarcadoresSelecionados.includes(bio) ? 'esta-selecionado' : ''}>
                  <input
                    type="checkbox"
                    checked={biomarcadoresSelecionados.includes(bio)}
                    onChange={() => alternarBiomarcador(bio)}
                  />
                  {bio}
                </label>
              ))}
              {!tipoCancer ? <p className="opaco">Selecione o tipo de câncer para carregar biomarcadores.</p> : null}
            </div>
          </Card>

          <Card className="coluna-12" title="Anexar documentos" subtitle="O arquivo será salvo no banco e vinculado ao paciente">
            <FileUpload title={arquivo ? arquivo.name : 'Arraste exames ou documentos para cá'} onFileSelected={setArquivo} />
          </Card>
        </div>
      </form>
    </MainLayout>
  );
}
