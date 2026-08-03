import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { CancerProfile, SimulationTreatment } from '../../types/simulacao';
import { createCustomSimulationTreatment } from '../../utils/api';
import { Modal } from '../Modal/Modal';
import './CustomTreatmentModal.css';

type Props = {
  open: boolean;
  patientId: string;
  profile: CancerProfile;
  treatments: SimulationTreatment[];
  onClose: () => void;
  onCreated: (treatment: SimulationTreatment) => void;
};

const categoryOptions = [
  ['chemotherapy', 'Quimioterapia'],
  ['immunotherapy', 'Imunoterapia'],
  ['targeted', 'Terapia-alvo'],
  ['hormone', 'Hormonioterapia'],
  ['support', 'Suporte clínico'],
  ['procedure', 'Procedimento'],
] as const;

function splitList(value: string) {
  return value.split(/[,;\n]/).map((item) => item.trim()).filter(Boolean);
}

function agentNames(treatment?: SimulationTreatment) {
  return (treatment?.agents || [])
    .map((agent) => String(agent.name || '').trim())
    .filter(Boolean);
}

export function CustomTreatmentModal({ open, patientId, profile, treatments, onClose, onCreated }: Props) {
  const curatedTreatments = useMemo(
    () => treatments.filter((item) => item.sourceKind !== 'custom' && item.categoryCode !== 'procedure'),
    [treatments],
  );
  const [name, setName] = useState('');
  const [scope, setScope] = useState<'patient' | 'professional'>('patient');
  const [category, setCategory] = useState<(typeof categoryOptions)[number][0]>('chemotherapy');
  const [indication, setIndication] = useState('');
  const [mechanism, setMechanism] = useState('');
  const [baseTreatmentCode, setBaseTreatmentCode] = useState('');
  const [agents, setAgents] = useState('');
  const [lineOfTherapy, setLineOfTherapy] = useState('');
  const [treatmentIntent, setTreatmentIntent] = useState('');
  const [dose, setDose] = useState('');
  const [interval, setInterval] = useState('');
  const [biomarkers, setBiomarkers] = useState('');
  const [monitoring, setMonitoring] = useState('');
  const [evidenceTitle, setEvidenceTitle] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [evidenceLevel, setEvidenceLevel] = useState<'LEVEL_A' | 'LEVEL_B' | 'LEVEL_C' | 'LEVEL_D'>('LEVEL_D');
  const [regulatoryStatus, setRegulatoryStatus] = useState<'anvisa_verified' | 'institutional' | 'not_verified'>('not_verified');
  const [offLabel, setOffLabel] = useState(false);
  const [experimental, setExperimental] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const baseTreatment = curatedTreatments.find((item) => item.id === baseTreatmentCode);
  const expectedAgents = agentNames(baseTreatment);
  const informedAgents = splitList(agents);
  const sameAgentSet = expectedAgents.length > 0
    && [...expectedAgents].sort().join('|').toLowerCase() === [...informedAgents].sort().join('|').toLowerCase();
  const modelStatus = !baseTreatment
    ? 'Registro clínico: não será liberado para simulação até receber uma base matemática revisada.'
    : sameAgentSet
      ? 'Simulação aproximada: herdará os parâmetros do protocolo-base e reduzirá a confiança do modelo.'
      : 'Registro clínico: os agentes diferem da base e o protocolo não será simulável.';

  useEffect(() => {
    if (!open) return;
    setError('');
    setAcknowledged(false);
  }, [open]);

  function selectBase(code: string) {
    setBaseTreatmentCode(code);
    const selected = curatedTreatments.find((item) => item.id === code);
    if (!selected) return;
    setName(`${selected.nome} - protocolo personalizado`);
    setCategory(selected.categoryCode || 'chemotherapy');
    setIndication(selected.indicacao);
    setMechanism(selected.descricao);
    setAgents(agentNames(selected).join(', '));
    setBiomarkers((selected.biomarcadores || []).join(', '));
    setMonitoring((selected.monitoramento || []).join(', '));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!acknowledged) return;
    setSaving(true);
    setError('');
    try {
      const created = await createCustomSimulationTreatment(patientId, {
        name,
        scope,
        cancerGroup: profile === 'cpnpc' ? 'pulmao' : profile === 'todos' ? 'outro' : profile,
        category,
        indication,
        mechanism,
        lineOfTherapy: lineOfTherapy || undefined,
        treatmentIntent: treatmentIntent || undefined,
        agentNames: informedAgents,
        doseSchedule: { dose: dose || null, interval: interval || null },
        biomarkerLabels: splitList(biomarkers),
        monitoring: splitList(monitoring),
        baseTreatmentCode: baseTreatmentCode || undefined,
        evidenceTitle: evidenceTitle || undefined,
        evidenceUrl: evidenceUrl || undefined,
        evidenceLevel,
        regulatoryStatus,
        offLabel,
        experimental,
        acknowledged: true,
      });
      onCreated(created);
      onClose();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Não foi possível cadastrar o protocolo personalizado.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Adicionar protocolo personalizado"
      description="O cadastro registra uma hipótese clínica; a liberação matemática depende de uma base rastreável."
    >
      <form className="protocolo-personalizado" onSubmit={submit}>
        <section className="protocolo-personalizado__aviso" aria-live="polite">
          <strong>{baseTreatment && sameAgentSet ? 'Aproximação matemática disponível' : 'Somente registro clínico'}</strong>
          <p>{modelStatus}</p>
        </section>

        <div className="protocolo-personalizado__grade protocolo-personalizado__grade--2">
          <label>
            <span>Protocolo-base do modelo</span>
            <select value={baseTreatmentCode} onChange={(event) => selectBase(event.target.value)}>
              <option value="">Sem base matemática</option>
              {curatedTreatments.map((item) => (
                <option key={item.id} value={item.id}>{item.nome}{item.eligible === false ? ' (critério pendente)' : ''}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Escopo</span>
            <select value={scope} onChange={(event) => setScope(event.target.value as 'patient' | 'professional')}>
              <option value="patient">Somente este paciente</option>
              <option value="professional">Minha biblioteca profissional</option>
            </select>
          </label>
        </div>

        <div className="protocolo-personalizado__grade protocolo-personalizado__grade--2">
          <label>
            <span>Nome do protocolo</span>
            <input required minLength={3} value={name} onChange={(event) => setName(event.target.value)} />
          </label>
          <label>
            <span>Modalidade</span>
            <select value={category} onChange={(event) => setCategory(event.target.value as typeof category)}>
              {categoryOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        </div>

        <label>
          <span>Agentes</span>
          <input required value={agents} onChange={(event) => setAgents(event.target.value)} placeholder="Ex.: Carboplatina, Paclitaxel" />
          <small>Separe por vírgula. Alterar os agentes do protocolo-base bloqueia a simulação até revisão.</small>
        </label>

        <div className="protocolo-personalizado__grade protocolo-personalizado__grade--2">
          <label>
            <span>Indicação e contexto</span>
            <textarea required minLength={3} value={indication} onChange={(event) => setIndication(event.target.value)} />
          </label>
          <label>
            <span>Mecanismo</span>
            <textarea required minLength={2} value={mechanism} onChange={(event) => setMechanism(event.target.value)} />
          </label>
        </div>

        <div className="protocolo-personalizado__grade protocolo-personalizado__grade--4">
          <label><span>Linha</span><input value={lineOfTherapy} onChange={(event) => setLineOfTherapy(event.target.value)} placeholder="1L, 2L..." /></label>
          <label><span>Intenção</span><input value={treatmentIntent} onChange={(event) => setTreatmentIntent(event.target.value)} placeholder="Curativa, paliativa..." /></label>
          <label><span>Dose registrada</span><input value={dose} onChange={(event) => setDose(event.target.value)} placeholder="Ex.: AUC 5" /></label>
          <label><span>Intervalo</span><input value={interval} onChange={(event) => setInterval(event.target.value)} placeholder="Ex.: a cada 21 dias" /></label>
        </div>

        <div className="protocolo-personalizado__grade protocolo-personalizado__grade--2">
          <label><span>Biomarcadores/condições</span><input value={biomarkers} onChange={(event) => setBiomarkers(event.target.value)} /></label>
          <label><span>Monitoramento</span><input value={monitoring} onChange={(event) => setMonitoring(event.target.value)} /></label>
        </div>

        <fieldset>
          <legend>Evidência e situação regulatória</legend>
          <div className="protocolo-personalizado__grade protocolo-personalizado__grade--2">
            <label><span>Título da fonte</span><input value={evidenceTitle} onChange={(event) => setEvidenceTitle(event.target.value)} /></label>
            <label><span>Link da fonte</span><input type="url" value={evidenceUrl} onChange={(event) => setEvidenceUrl(event.target.value)} /></label>
            <label>
              <span>Nível informado</span>
              <select value={evidenceLevel} onChange={(event) => setEvidenceLevel(event.target.value as typeof evidenceLevel)}>
                <option value="LEVEL_A">A - guideline/meta-análise</option>
                <option value="LEVEL_B">B - estudo controlado/coorte</option>
                <option value="LEVEL_C">C - observacional</option>
                <option value="LEVEL_D">D - heurístico/opinião</option>
              </select>
            </label>
            <label>
              <span>Situação regulatória</span>
              <select value={regulatoryStatus} onChange={(event) => setRegulatoryStatus(event.target.value as typeof regulatoryStatus)}>
                <option value="not_verified">Não verificada</option>
                <option value="institutional">Protocolo institucional</option>
                <option value="anvisa_verified">Bula/registro Anvisa verificado pelo profissional</option>
              </select>
            </label>
          </div>
          <div className="protocolo-personalizado__opcoes">
            <label><input type="checkbox" checked={offLabel} onChange={(event) => setOffLabel(event.target.checked)} />Uso off-label</label>
            <label><input type="checkbox" checked={experimental} onChange={(event) => setExperimental(event.target.checked)} />Experimental/ensaio clínico</label>
          </div>
        </fieldset>

        <label className="protocolo-personalizado__confirmacao">
          <input type="checkbox" checked={acknowledged} onChange={(event) => setAcknowledged(event.target.checked)} />
          <span>Confirmo que este cadastro não transforma o protocolo em indicação clínica validada e que parâmetros herdados são apenas uma aproximação de pesquisa.</span>
        </label>

        {error ? <p className="protocolo-personalizado__erro" role="alert">{error}</p> : null}
        <div className="protocolo-personalizado__acoes">
          <button type="button" onClick={onClose}>Cancelar</button>
          <button type="submit" disabled={!acknowledged || saving}>{saving ? 'Salvando...' : 'Cadastrar protocolo'}</button>
        </div>
      </form>
    </Modal>
  );
}
