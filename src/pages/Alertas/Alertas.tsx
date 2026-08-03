import { useEffect, useMemo, useState } from 'react';
import { AlertCard } from '../../components/AlertCard/AlertCard';
import { Card } from '../../components/Card/Card';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import type { Alerta, NivelAlerta } from '../../types/alerta';
import { listAlerts, listPatients, type AlertaApi } from '../../utils/api';
import './Alertas.css';

function nivelVisual(level: number): NivelAlerta {
  if (level >= 3) return 'critico';
  if (level === 2) return 'atencao';
  return 'informativo';
}

function parseTriggerData(value: AlertaApi['trigger_data']): Record<string, unknown> {
  if (!value) return {};
  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return value;
}

function tituloAlerta(alert: AlertaApi) {
  if (alert.trigger_type === 'document_level_3') return 'Laudo com nível 3';
  if (alert.trigger_type === 'document_confluence') return 'Confluência de risco em documentos';
  if (alert.trigger_type === 'document_isolated_change') return 'Alteração isolada em documento';
  return alert.trigger_type || `Alerta nível ${alert.level}`;
}

function valorTexto(value: unknown): string {
  if (value == null || value === '') return 'Não disponível';
  if (Array.isArray(value)) {
    const text: string = value.map(valorTexto).filter((item) => item !== 'Não disponível').join(', ');
    return text || 'Não disponível';
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const interpreted = record.resumo || record.summary || record.nome || record.name || record.valor || record.value || record.status;
    return interpreted ? valorTexto(interpreted) : 'Dado estruturado disponível';
  }
  const text = String(value);
  return text.length > 180 ? `${text.slice(0, 177)}...` : text;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function isTechnicalField(field: string) {
  return /(^id$|_id$|uuid|file_name|document_type|document_id|patient_id|trigger_type|raw|json|internal)/i.test(field);
}

function isUuidLike(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function rotuloCampo(field: string) {
  const labels: Record<string, string> = {
    tipo_exame: 'Exame',
    biomarcador: 'Biomarcador',
    marker: 'Biomarcador',
    variable: 'Variável',
    nivel: 'Nível',
    resumo: 'Resumo',
    status: 'Status',
    tendencia: 'Tendência',
    clinical_summary: 'Resumo clínico',
  };
  return labels[field] || field.replace(/_/g, ' ');
}

function exameRelacionado(triggerData: Record<string, unknown>) {
  const tipoExame = valorTexto(triggerData.tipo_exame || triggerData.exam_type || triggerData.exame);
  if (tipoExame !== 'Não disponível' && !isUuidLike(tipoExame)) return tipoExame;
  const documentType = String(triggerData.document_type || '').toLowerCase();
  if (documentType === 'imagem') return 'Exame de imagem';
  if (documentType === 'laboratorio') return 'Exame laboratorial';
  if (documentType === 'laudo') return 'Laudo clínico';
  return 'Documento clínico relacionado';
}

function interpretarRiscoClinico(value: unknown, alert: AlertaApi) {
  const risco = asRecord(value);
  const nivel = Number(risco.nivel ?? risco.level ?? alert.level);
  const resumo = valorTexto(risco.resumo || risco.summary || risco.justificativa || risco.reason);
  if (resumo !== 'Não disponível') return `Nível ${Number.isFinite(nivel) ? nivel : alert.level} identificado: ${resumo}`;
  if (alert.trigger_type === 'document_level_3' || alert.level >= 3) {
    return 'Nível 3 identificado porque o laudo contém indicação de urgência clínica.';
  }
  if (alert.trigger_type === 'document_confluence') {
    return 'Confluência de risco identificada entre sinais clínicos recentes.';
  }
  if (alert.trigger_type === 'document_isolated_change') {
    return 'Alteração isolada detectada em documento recente e marcada para acompanhamento.';
  }
  return alert.clinical_context || 'Alerta gerado por alteração clínica recente.';
}

function primeiroBiomarcador(triggerData: Record<string, unknown>) {
  const biomarcadores = triggerData.biomarcadores_alterados;
  if (Array.isArray(biomarcadores) && biomarcadores.length) {
    const primeiro = biomarcadores[0];
    if (primeiro && typeof primeiro === 'object') {
      const record = primeiro as Record<string, unknown>;
      return valorTexto(record.nome || record.name || record.codigo || record.code);
    }
    return valorTexto(primeiro);
  }
  return valorTexto(triggerData.biomarcador || triggerData.marker || triggerData.variable);
}

function tendenciaAlerta(alert: AlertaApi, triggerData: Record<string, unknown>) {
  if (triggerData.tendencia) return valorTexto(triggerData.tendencia);
  if (alert.trigger_type.includes('confluence')) return 'Confluência entre sinais recentes';
  if (alert.trigger_type.includes('isolated')) return 'Alteração isolada a monitorar';
  if (alert.level >= 3) return 'Sinal crítico ativo';
  return 'Sinal informativo sem tendência consolidada';
}

function mapAlert(alert: AlertaApi, patientName: string): Alerta {
  const triggerData = parseTriggerData(alert.trigger_data);
  const camposPrioritarios = ['tipo_exame', 'biomarcador', 'marker', 'variable', 'nivel', 'resumo', 'status', 'tendencia'];
  const entradas = [
    ...camposPrioritarios.flatMap((campo) => triggerData[campo] ? [[campo, triggerData[campo]] as [string, unknown]] : []),
    ...Object.entries(triggerData).filter(([campo]) => !camposPrioritarios.includes(campo) && !isTechnicalField(campo)),
  ];
  const status = nivelVisual(alert.level) === 'critico' ? 'critico' as const : nivelVisual(alert.level) === 'atencao' ? 'atencao' as const : 'estavel' as const;
  const variaveis = entradas
    .map(([nome, valor]) => ({
    nome: rotuloCampo(nome),
    valor: valorTexto(valor),
    status,
  }))
    .filter((item) => item.valor !== 'Não disponível' && !isUuidLike(item.valor))
    .slice(0, 4);
  const exame = exameRelacionado(triggerData);
  const biomarcador = primeiroBiomarcador(triggerData);

  return {
    id: alert.id,
    pacienteId: alert.patient_id,
    paciente: patientName,
    titulo: tituloAlerta(alert),
    descricao: alert.clinical_context,
    nivel: nivelVisual(alert.level),
    tempo: new Date(alert.created_at).toLocaleString('pt-BR'),
    variaveis,
    recomendacao: alert.is_resolved ? 'Alerta resolvido.' : 'Avaliar contexto clínico e registrar conduta.',
    origem: 'Motor de alertas clínicos',
    dadoGerador: interpretarRiscoClinico(triggerData.risco_clinico || triggerData.clinical_summary, alert),
    exame,
    biomarcador,
    tendencia: tendenciaAlerta(alert, triggerData),
    revisar: 'Abrir o paciente e revisar o exame relacionado, os valores extraídos e a evolução clínica.',
  };
}

export function Alertas() {
  const [alertas, setAlertas] = useState<Alerta[]>([]);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    Promise.all([listAlerts(), listPatients()])
      .then(([alerts, patients]) => {
        const patientMap = new Map(patients.map((patient) => [patient.id, patient.nome]));
        setAlertas(alerts.map((alert) => mapAlert(alert, patientMap.get(alert.patient_id) || 'Paciente')));
      })
      .catch((error) => setErro(error instanceof Error ? error.message : 'Não foi possível carregar alertas.'))
      .finally(() => setCarregando(false));
  }, []);

  const grupos = useMemo(() => [
    { titulo: 'Alertas críticos', nivel: 'critico' as const },
    { titulo: 'Alertas de atenção', nivel: 'atencao' as const },
    { titulo: 'Alertas informativos', nivel: 'informativo' as const },
  ], []);

  return (
    <MainLayout withSidebar>
      <div className="pagina pagina-alertas">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Motor de alerta</p>
            <h1 className="pagina__titulo">Alertas clínicos</h1>
            <p className="pagina__descricao">Eventos calculados para os pacientes vinculados ao profissional logado.</p>
          </div>
        </header>
        {carregando ? <p className="opaco">Carregando alertas...</p> : null}
        {erro ? <p className="campo__erro">{erro}</p> : null}
        {grupos.map((grupo) => {
          const itens = alertas.filter((alerta) => alerta.nivel === grupo.nivel);
          return (
            <Card key={grupo.nivel} title={grupo.titulo}>
              <div className="alertas-lista">
                {itens.map((alerta) => <AlertCard key={alerta.id} alerta={alerta} />)}
                {!itens.length ? <p className="opaco">Nenhum alerta deste tipo para esta conta.</p> : null}
              </div>
            </Card>
          );
        })}
      </div>
    </MainLayout>
  );
}
