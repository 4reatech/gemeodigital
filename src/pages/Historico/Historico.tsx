import { useParams } from 'react-router-dom';
import { Card } from '../../components/Card/Card';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { getPacienteById } from '../../data/mockPacientes';

/* Página de histórico clínico — linha do tempo de eventos do paciente */
export function Historico() {
  const { id } = useParams();
  const paciente = getPacienteById(id);

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Histórico</p>
            <h1 className="pagina__titulo">{paciente?.nome ?? 'Paciente'}</h1>
          </div>
        </header>
        <Card title="Eventos clínicos">
          <div className="linha-tempo">
            {(paciente?.historico ?? []).map((evento) => (
              <article key={evento.id} className="linha-tempo__item">
                <span />
                <div><strong>{evento.titulo}</strong><small>{evento.data}</small><p>{evento.descricao}</p></div>
              </article>
            ))}
          </div>
        </Card>
      </div>
    </MainLayout>
  );
}
