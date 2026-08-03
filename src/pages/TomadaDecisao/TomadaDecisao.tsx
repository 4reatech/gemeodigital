import { Link, useParams } from 'react-router-dom';
import { Card } from '../../components/Card/Card';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';

export function TomadaDecisao() {
  const { id } = useParams();
  const destino = id ? `/pacientes/${id}/simulacao` : '/pacientes';

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Fluxo atualizado</p>
            <h1 className="pagina__titulo">Revisão de cenário clínico</h1>
            <p className="pagina__descricao">
              As hipóteses terapêuticas agora são revisadas no Gêmeo Digital, com dados usados, incerteza, auditoria e relatório persistido.
            </p>
          </div>
        </header>
        <Card title="Abrir Gêmeo Digital">
          <p className="pagina__descricao">
            Esta rota foi mantida apenas para compatibilidade com links antigos. O fluxo ativo não gera recomendação automática nem escolhe tratamento ideal.
          </p>
          <Link to={destino}>Ir para o Gêmeo Digital</Link>
        </Card>
      </div>
    </MainLayout>
  );
}
