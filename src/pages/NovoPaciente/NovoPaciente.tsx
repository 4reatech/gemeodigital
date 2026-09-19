import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { Input, Select } from '../../components/Input/Input';
import { PriorTreatmentHistory } from '../../components/PriorTreatmentHistory/PriorTreatmentHistory';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { CATALOGO_TIPOS_CANCER, perfilPorTipoCancer } from '../../data/cancerTypeCatalog';
import type { TratamentoAnterior } from '../../types/paciente';
import { createPatient } from '../../utils/api';

const CPF_DIGITS_MAX_LENGTH = 11;
const CPF_FORMATADO_MAX_LENGTH = 14;
const CPF_REGEX = /^\d{3}\.\d{3}\.\d{3}-\d{2}$/;
const LINHAS_COM_HISTORICO_OBRIGATORIO = ['2L', '3L+', 'Recidiva pós-adjuvância'];

function novaLinhaAnterior(linha: number): TratamentoAnterior {
  return { linha, protocolo: '', motivoEncerramento: '' };
}

function minimoLinhasAnteriores(linhaAtual: string, recebeuTratamentoAnterior: string) {
  if (linhaAtual === '3L+') return 2;
  if (linhaAtual === '2L' || linhaAtual === 'Recidiva pós-adjuvância') return 1;
  if (linhaAtual === 'Ensaio clínico' && recebeuTratamentoAnterior === 'sim') return 1;
  return 0;
}

function resumoTratamentosAnteriores(tratamentos: TratamentoAnterior[]) {
  return tratamentos
    .map((tratamento) => {
      const periodo = [tratamento.dataInicio, tratamento.dataFim].filter(Boolean).join(' a ');
      const detalhes = [
        `${tratamento.linha}ª linha: ${tratamento.protocolo || 'protocolo não informado'}`,
        periodo ? `período ${periodo}` : '',
        tratamento.ciclos ? `${tratamento.ciclos} ciclo(s)` : '',
        tratamento.melhorResposta ? `melhor resposta: ${tratamento.melhorResposta}` : '',
        tratamento.motivoEncerramento ? `encerramento: ${tratamento.motivoEncerramento}` : '',
        tratamento.toxicidadeRelevante ? `toxicidade: ${tratamento.toxicidadeRelevante}` : '',
      ].filter(Boolean);
      return detalhes.join('; ');
    })
    .join('\n');
}

function calcularBsaDubois(peso: string, altura: string) {
  const pesoKg = Number(peso);
  const alturaCm = Number(altura);
  if (!Number.isFinite(pesoKg) || !Number.isFinite(alturaCm) || pesoKg <= 0 || alturaCm <= 0) return null;
  return 0.007184 * (pesoKg ** 0.425) * (alturaCm ** 0.725);
}

function formatarCpf(valor: string) {
  const numeros = valor.replace(/\D/g, '').slice(0, CPF_DIGITS_MAX_LENGTH);
  if (numeros.length <= 3) return numeros;
  if (numeros.length <= 6) return `${numeros.slice(0, 3)}.${numeros.slice(3)}`;
  if (numeros.length <= 9) return `${numeros.slice(0, 3)}.${numeros.slice(3, 6)}.${numeros.slice(6)}`;
  return `${numeros.slice(0, 3)}.${numeros.slice(3, 6)}.${numeros.slice(6, 9)}-${numeros.slice(9)}`;
}

export function NovoPaciente() {
  const navigate = useNavigate();
  const [salvo, setSalvo] = useState(false);
  const [erro, setErro] = useState('');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [cpf, setCpf] = useState('');
  const [idade, setIdade] = useState('');
  const [sexo, setSexo] = useState('');
  const [tipoCancer, setTipoCancer] = useState('');
  const [subtipo, setSubtipo] = useState('');
  const [estagio, setEstagio] = useState('');
  const [intencao, setIntencao] = useState('');
  const [modalidade, setModalidade] = useState('');
  const [linhaTratamento, setLinhaTratamento] = useState('');
  const [ecog, setEcog] = useState('');
  const [pesoKg, setPesoKg] = useState('');
  const [alturaCm, setAlturaCm] = useState('');
  const [dataDiagnostico, setDataDiagnostico] = useState('');
  const [recebeuTratamentoAnterior, setRecebeuTratamentoAnterior] = useState('');
  const [tratamentosAnteriores, setTratamentosAnteriores] = useState<TratamentoAnterior[]>([]);
  const [tempoRecidivaMeses, setTempoRecidivaMeses] = useState('');
  const [biomarcadoresSelecionados, setBiomarcadoresSelecionados] = useState<string[]>([]);
  const [admissao, setAdmissao] = useState('');
  const [statusProcessamento, setStatusProcessamento] = useState('');
  const [erroCpf, setErroCpf] = useState('');

  const perfil = useMemo(() => (tipoCancer ? perfilPorTipoCancer(tipoCancer) : null), [tipoCancer]);
  const bsaCalculada = useMemo(() => calcularBsaDubois(pesoKg, alturaCm), [pesoKg, alturaCm]);
  const minimoHistorico = minimoLinhasAnteriores(linhaTratamento, recebeuTratamentoAnterior);
  const exigeHistoricoLinha = minimoHistorico > 0;

  function alterarTipoCancer(novoTipo: string) {
    setTipoCancer(novoTipo);
    setSubtipo('');
    setBiomarcadoresSelecionados([]);
    const novoPerfil = novoTipo ? perfilPorTipoCancer(novoTipo) : null;
    setEstagio(novoPerfil?.estagiosSugeridos.length === 1 ? novoPerfil.estagiosSugeridos[0] : '');
    setIntencao(novoPerfil?.intencoesSugeridas.length === 1 ? novoPerfil.intencoesSugeridas[0] : '');
    setModalidade(novoPerfil?.modalidadesSugeridas.length === 1 ? novoPerfil.modalidadesSugeridas[0] : '');
  }

  function alternarBiomarcador(nome: string) {
    setBiomarcadoresSelecionados((atuais) =>
      atuais.includes(nome) ? atuais.filter((item) => item !== nome) : [...atuais, nome],
    );
  }

  function atualizarCpf(valor: string) {
    const proximoCpf = formatarCpf(valor);
    setCpf(proximoCpf);
    if (erroCpf && (!proximoCpf || CPF_REGEX.test(proximoCpf))) setErroCpf('');
  }

  function alterarLinhaTratamento(novaLinha: string) {
    setLinhaTratamento(novaLinha);
    const historicoObrigatorio = LINHAS_COM_HISTORICO_OBRIGATORIO.includes(novaLinha);
    const quantidadeMinima = minimoLinhasAnteriores(novaLinha, historicoObrigatorio ? 'sim' : recebeuTratamentoAnterior);
    if (novaLinha !== 'Ensaio clínico') setRecebeuTratamentoAnterior(historicoObrigatorio ? 'sim' : 'nao');
    if (quantidadeMinima > tratamentosAnteriores.length) {
      setTratamentosAnteriores((atuais) => [
        ...atuais,
        ...Array.from({ length: quantidadeMinima - atuais.length }, (_, indice) => novaLinhaAnterior(atuais.length + indice + 1)),
      ]);
    }
  }

  function alterarTratamentoAnteriorEnsaio(valor: string) {
    setRecebeuTratamentoAnterior(valor);
    if (valor === 'sim' && tratamentosAnteriores.length === 0) {
      setTratamentosAnteriores([novaLinhaAnterior(1)]);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErro('');
    setErroCpf('');
    if (cpf && !CPF_REGEX.test(cpf)) {
      setErroCpf('CPF pode estar mal escrito. Use 000.000.000-00.');
      return;
    }
    if (!ecog || !pesoKg || !alturaCm || !dataDiagnostico || !intencao || !modalidade || !linhaTratamento) {
      setErro('Preencha ECOG, peso, altura, data do diagnóstico, intenção, modalidade e linha antes de salvar.');
      return;
    }
    if (linhaTratamento === 'Ensaio clínico' && !recebeuTratamentoAnterior) {
      setErro('Informe se o paciente já recebeu tratamento sistêmico antes do ensaio clínico.');
      return;
    }
    if (linhaTratamento === 'Recidiva pós-adjuvância' && !tempoRecidivaMeses) {
      setErro('Informe em quantos meses após o termino da adjuvancia ocorreu a recidiva.');
      return;
    }
    setSalvo(true);

    try {
      const paciente = await createPatient({
        name: nome,
        birth_date: undefined,
        sex: sexo || undefined,
        tumor_type: [tipoCancer, subtipo].filter(Boolean).join(' - '),
        treatment_line: [linhaTratamento, modalidade].filter(Boolean).join(' / ') || 'Não definida',
        ecog: Number(ecog),
        demographics: {
          email,
          cpf,
          age: idade ? Number(idade) : undefined,
          sex: sexo,
          stage: estagio,
          histology_subtype: subtipo,
          treatment_intent: intencao,
          treatment_modality: modalidade,
          treatment_line: linhaTratamento,
          weight_kg: Number(pesoKg),
          height_cm: Number(alturaCm),
          bsa: bsaCalculada ? Number(bsaCalculada.toFixed(2)) : undefined,
          diagnosis_date: dataDiagnostico,
          had_prior_systemic_treatment: exigeHistoricoLinha,
          previous_treatments: (exigeHistoricoLinha ? tratamentosAnteriores : []).map((tratamento, indice) => ({
            line_number: indice + 1,
            regimen: tratamento.protocolo.trim(),
            started_at: tratamento.dataInicio || null,
            ended_at: tratamento.dataFim || null,
            cycles: tratamento.ciclos || null,
            best_response: tratamento.melhorResposta || null,
            discontinuation_reason: tratamento.motivoEncerramento || null,
            relevant_toxicity: tratamento.toxicidadeRelevante?.trim() || null,
          })),
          previous_lines_history: resumoTratamentosAnteriores(tratamentosAnteriores),
          previous_line_change_reason: tratamentosAnteriores.at(-1)?.motivoEncerramento || '',
          adjuvant_recurrence_months: tempoRecidivaMeses ? Number(tempoRecidivaMeses) : undefined,
          biomarkers: biomarcadoresSelecionados.join(', '),
          biomarkers_selected: biomarcadoresSelecionados,
          cancer_type_id: perfil?.id,
          admission_date: admissao,
        },
      });

      navigate(`/pacientes/${paciente.id}`);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível salvar o paciente.');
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
              <Input
                label="CPF (opcional)"
                placeholder="000.000.000-00"
                value={cpf}
                onChange={(event) => atualizarCpf(event.target.value)}
                maxLength={CPF_FORMATADO_MAX_LENGTH}
                inputMode="numeric"
                pattern="\d{3}\.\d{3}\.\d{3}-\d{2}"
                title="Digite 11 números. O sistema formata automaticamente como 000.000.000-00."
                error={erroCpf}
              />
              <Input label="Idade" type="number" min={0} value={idade} onChange={(event) => setIdade(event.target.value)} />
              <Select label="Sexo biológico" value={sexo} onChange={(event) => setSexo(event.target.value)}>
                <option value="">Não informado</option>
                <option value="feminino">Feminino</option>
                <option value="masculino">Masculino</option>
              </Select>

              <Select label="Tipo de câncer" value={tipoCancer} onChange={(event) => alterarTipoCancer(event.target.value)} required>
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

              <Select label="Linha de tratamento" value={linhaTratamento} onChange={(event) => alterarLinhaTratamento(event.target.value)} required>
                <option value="" disabled>Selecione</option>
                <option>1L</option>
                <option>2L</option>
                <option>3L+</option>
                <option>Recidiva pós-adjuvância</option>
                <option>Ensaio clínico</option>
              </Select>

              <Select label="ECOG Performance Status" value={ecog} onChange={(event) => setEcog(event.target.value)} required>
                <option value="" disabled>Selecione</option>
                <option value="0">0 - Assintomático</option>
                <option value="1">1 - Sintomático, ambulatorial</option>
                <option value="2">2 - Limitado, não acamado</option>
                <option value="3">3 - Parcialmente acamado</option>
                <option value="4">4 - Totalmente acamado</option>
              </Select>
              <Input label="Peso (kg)" type="number" min={1} step="0.1" value={pesoKg} onChange={(event) => setPesoKg(event.target.value)} required />
              <Input label="Altura (cm)" type="number" min={30} step="0.1" value={alturaCm} onChange={(event) => setAlturaCm(event.target.value)} required />
              <Input label="Data do diagnóstico original" type="date" value={dataDiagnostico} onChange={(event) => setDataDiagnostico(event.target.value)} required />
              <Input label="Data de admissão" type="date" value={admissao} onChange={(event) => setAdmissao(event.target.value)} />
            </div>
            <p className="opaco">
              BSA DuBois calculada: {bsaCalculada ? `${bsaCalculada.toFixed(2)} m²` : 'preencha peso e altura'}.
            </p>
            {linhaTratamento === 'Ensaio clínico' ? (
              <div className="grade-formulario">
                <Select
                  className="coluna-12"
                  label="Já recebeu tratamento sistêmico anterior?"
                  value={recebeuTratamentoAnterior}
                  onChange={(event) => alterarTratamentoAnteriorEnsaio(event.target.value)}
                  required
                >
                  <option value="" disabled>Selecione</option>
                  <option value="nao">Não</option>
                  <option value="sim">Sim</option>
                </Select>
              </div>
            ) : null}
            {exigeHistoricoLinha ? (
              <div className="grade-formulario">
                <PriorTreatmentHistory
                  tratamentos={tratamentosAnteriores}
                  minimoEsperado={minimoHistorico}
                  onChange={setTratamentosAnteriores}
                />
                {linhaTratamento === 'Recidiva pós-adjuvância' ? (
                  <Input
                    label="Meses até a recidiva pós-adjuvância"
                    type="number"
                    min={0}
                    value={tempoRecidivaMeses}
                    onChange={(event) => setTempoRecidivaMeses(event.target.value)}
                    required
                  />
                ) : null}
              </div>
            ) : null}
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

          <Card className="coluna-12" title="Documentos clínicos" subtitle="Salve o paciente primeiro. Em seguida, envie exames no perfil para revisar cada valor antes do processamento.">
            <p className="opaco">A plataforma não salva biomarcadores automaticamente no cadastro inicial.</p>
          </Card>
        </div>
      </form>
    </MainLayout>
  );
}
