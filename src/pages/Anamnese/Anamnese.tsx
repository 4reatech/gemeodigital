import { useParams } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { Input, Textarea } from '../../components/Input/Input';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { getPacienteById } from '../../data/mockPacientes';

/* Página de anamnese — registro clínico de sintomas e observações */
export function Anamnese() {
  const { id } = useParams();
  const paciente = getPacienteById(id);

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Anamnese</p>
            <h1 className="pagina__titulo">{paciente?.nome ?? 'Paciente'}</h1>
            <p className="pagina__descricao">
              Registro clínico simulado para sintomas, antecedentes e observações de consulta.
            </p>
          </div>
        </header>
        <Card title="Cadastro ou edição de informações clínicas">
          <div className="grade-formulario">
            <Input label="Queixa principal" placeholder="Fadiga, tosse, febre..." />
            <Input label="Início dos sintomas" type="date" />
            <Textarea label="Historia da doenca atual" />
            <Textarea label="Observações do médico" />
          </div>
          <div className="acoes-formulario"><Button>Salvar anamnese</Button></div>
        </Card>
      </div>
    </MainLayout>
  );
}
