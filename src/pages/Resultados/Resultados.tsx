import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Card } from '../../components/Card/Card';
import { MetricCard } from '../../components/MetricCard/MetricCard';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import type { BiomarkerSnapshot } from '../../utils/api';
import { biomarkerMetrics, getLatestBiomarkers, getPatient } from '../../utils/api';
import type { Paciente } from '../../types/paciente';

export function Resultados() {
  const { id } = useParams();
  const [paciente, setPaciente] = useState<Paciente | null>(null);
  const [snapshot, setSnapshot] = useState<BiomarkerSnapshot | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    if (!id) return;
    Promise.all([getPatient(id), getLatestBiomarkers(id)])
      .then(([patient, biomarkers]) => {
        setPaciente(patient);
        setSnapshot(biomarkers);
      })
      .catch((error) => setErro(error instanceof Error ? error.message : 'Não foi possível carregar biomarcadores.'));
  }, [id]);

  const metricas = biomarkerMetrics(snapshot);

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Resultados</p>
            <h1 className="pagina__titulo">{paciente?.nome ?? 'Paciente'}</h1>
            <p className="pagina__descricao">Biomarcadores calculados a partir dos exames processados pelo motor.</p>
          </div>
        </header>
        {erro ? <p className="campo__erro">{erro}</p> : null}
        <Card title="Biomarcadores">
          {metricas.length ? (
            <div className="grade-metricas">{metricas.map((metric) => <MetricCard key={metric.nome} metric={metric} />)}</div>
          ) : <p className="opaco">Nenhum biomarcador calculado ainda. Lance hemograma/LDH na aba Upload exames do paciente.</p>}
        </Card>
      </div>
    </MainLayout>
  );
}
