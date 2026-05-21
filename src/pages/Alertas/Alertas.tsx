import { AlertCard } from '../../components/AlertCard/AlertCard';
import { Card } from '../../components/Card/Card';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { mockAlertas } from '../../data/mockAlertas';

/* Página de alertas clínicos agrupados por nível de criticidade */
export function Alertas() {
  const grupos = [
    { titulo: 'Alertas críticos', nivel: 'critico' },
    { titulo: 'Alertas de atenção', nivel: 'atencao' },
    { titulo: 'Alertas informativos', nivel: 'informativo' },
  ];

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Motor de alerta</p>
            <h1 className="pagina__titulo">Alertas clínicos</h1>
            <p className="pagina__descricao">
              Eventos graduados por baseline individual, confluência de variáveis e risco projetado.
            </p>
          </div>
        </header>
        {grupos.map((grupo) => (
          <Card key={grupo.nivel} title={grupo.titulo}>
            <div className="pagina">
              {mockAlertas.filter((alerta) => alerta.nivel === grupo.nivel).map((alerta) => <AlertCard key={alerta.id} alerta={alerta} />)}
            </div>
          </Card>
        ))}
      </div>
    </MainLayout>
  );
}
