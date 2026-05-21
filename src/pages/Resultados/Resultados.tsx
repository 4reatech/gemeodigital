import { useParams } from 'react-router-dom';
import { Card } from '../../components/Card/Card';
import { MetricCard } from '../../components/MetricCard/MetricCard';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { getPacienteById } from '../../data/mockPacientes';

/* Página de resultados — biomarcadores e métricas do gêmeo digital */
export function Resultados() {
  const { id } = useParams();
  const paciente = getPacienteById(id);

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Resultados</p>
            <h1 className="pagina__titulo">{paciente?.nome ?? 'Paciente'}</h1>
            <p className="pagina__descricao">Métricas atuais e tendência do gêmeo digital.</p>
          </div>
        </header>
        <Card title="Biomarcadores">
          <div className="grade-metricas">
            {(paciente?.metricas ?? []).map((metric) => <MetricCard key={metric.nome} metric={metric} />)}
          </div>
        </Card>
      </div>
    </MainLayout>
  );
}
