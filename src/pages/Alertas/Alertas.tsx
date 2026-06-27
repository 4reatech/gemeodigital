import { useEffect, useMemo, useState } from 'react';
import { AlertCard } from '../../components/AlertCard/AlertCard';
import { Card } from '../../components/Card/Card';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import type { Alerta, NivelAlerta } from '../../types/alerta';
import { listAlerts, listPatients, type AlertaApi } from '../../utils/api';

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
  if (alert.trigger_type === 'document_confluence') return 'Laudo com confluencia de risco';
  if (alert.trigger_type === 'document_isolated_change') return 'Laudo com alteracao isolada';
  return alert.trigger_type || `Alerta nível ${alert.level}`;
}

function mapAlert(alert: AlertaApi, patientName: string): Alerta {
  const triggerData = parseTriggerData(alert.trigger_data);
  const camposPrioritarios = ['file_name', 'tipo_exame', 'document_type', 'document_id'];
  const entradas = [
    ...camposPrioritarios.flatMap((campo) => triggerData[campo] ? [[campo, triggerData[campo]] as [string, unknown]] : []),
    ...Object.entries(triggerData).filter(([campo]) => !camposPrioritarios.includes(campo)),
  ];
  const variaveis = entradas.slice(0, 4).map(([nome, valor]) => ({
    nome,
    valor: typeof valor === 'object' ? JSON.stringify(valor) : String(valor),
    status: nivelVisual(alert.level) === 'critico' ? 'critico' as const : nivelVisual(alert.level) === 'atencao' ? 'atencao' as const : 'estavel' as const,
  }));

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
    { titulo: 'Alertas criticos', nivel: 'critico' as const },
    { titulo: 'Alertas de atenção', nivel: 'atencao' as const },
    { titulo: 'Alertas informativos', nivel: 'informativo' as const },
  ], []);

  return (
    <MainLayout withSidebar>
      <div className="pagina">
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
              <div className="pagina">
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
