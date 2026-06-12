import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Card } from '../../components/Card/Card';
import { EmptyState } from '../../components/EmptyState/EmptyState';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import type { TimelineEventApi, TimelineEventType, TimelineSeverity } from '../../utils/api';
import { getPatient, listPatientTimeline } from '../../utils/api';

const rotulosTipo: Record<TimelineEventType, string> = {
  EXAM: 'Exame',
  EXAM_UPLOAD: 'Upload de exame',
  SYMPTOM: 'Sintoma',
  ALERT: 'Alerta',
  APPOINTMENT: 'Consulta',
  MEDICAL_CONDUCT: 'Conduta',
  RISK_UPDATE: 'Risco clinico',
  NOTE: 'Nota',
};

const rotulosSeveridade: Record<TimelineSeverity, string> = {
  NONE: '',
  LOW: 'Baixa',
  MODERATE: 'Moderada',
  HIGH: 'Alta',
  CRITICAL: 'Critica',
};

function statusPorSeveridade(severity: TimelineSeverity): 'critico' | 'atencao' | 'monitoramento' | 'informativo' | 'sem-dados' {
  if (severity === 'CRITICAL') return 'critico';
  if (severity === 'HIGH') return 'atencao';
  if (severity === 'MODERATE') return 'monitoramento';
  if (severity === 'LOW') return 'informativo';
  return 'sem-dados';
}

function formatarData(value: string) {
  const data = new Date(value);
  if (Number.isNaN(data.getTime())) return 'Data nao informada';
  return `${data.toLocaleDateString('pt-BR')} - ${data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
}

/* Pagina de historico clinico real, alimentada pelo backend do paciente */
export function Historico() {
  const { id } = useParams();
  const [nomePaciente, setNomePaciente] = useState('Paciente');
  const [eventos, setEventos] = useState<TimelineEventApi[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (!id) return;

    let ativo = true;
    Promise.all([getPatient(id), listPatientTimeline(id, { limit: 100 })])
      .then(([paciente, timeline]) => {
        if (!ativo) return;
        setNomePaciente(paciente.nome);
        setEventos(timeline);
        setErro('');
      })
      .catch((error) => {
        if (ativo) setErro(error instanceof Error ? error.message : 'Nao foi possivel carregar o historico.');
      })
      .finally(() => {
        if (ativo) setCarregando(false);
      });

    return () => {
      ativo = false;
    };
  }, [id]);

  const erroExibido = id ? erro : 'Paciente nao informado.';

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Historico</p>
            <h1 className="pagina__titulo">{nomePaciente}</h1>
          </div>
        </header>
        <Card title="Linha do tempo clinica" subtitle="Eventos relevantes do acompanhamento do paciente em ordem cronologica.">
          {erroExibido ? <p className="campo__erro">{erroExibido}</p> : null}
          {id && carregando ? <p className="opaco">Carregando historico clinico...</p> : null}
          {id && !carregando && !eventos.length ? (
            <EmptyState
              title="Nenhum evento clinico registrado ainda."
              description="Quando exames, sintomas, alertas ou condutas forem cadastrados, eles aparecerao aqui em ordem cronologica."
            />
          ) : null}
          {id && !carregando && eventos.length ? (
            <div className="linha-tempo">
              {eventos.map((evento) => (
                <article key={evento.id} className="linha-tempo__item">
                  <span />
                  <div>
                    <strong>{evento.title}</strong>
                    <small>{formatarData(evento.event_date)} - {rotulosTipo[evento.event_type]}</small>
                    <p>{evento.description}</p>
                    {evento.severity !== 'NONE' ? (
                      <StatusBadge status={statusPorSeveridade(evento.severity)}>{rotulosSeveridade[evento.severity]}</StatusBadge>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          ) : null}
        </Card>
      </div>
    </MainLayout>
  );
}
