import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { Textarea } from '../../components/Input/Input';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { getPacienteById } from '../../data/mockPacientes';

/* Página de tomada de decisão clínica com justificativa obrigatória */
export function TomadaDecisao() {
  const { id } = useParams();
  const paciente = getPacienteById(id);
  const [confirmado, setConfirmado] = useState(false);

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Decisão clínica</p>
            <h1 className="pagina__titulo">Tomada de decisão — {paciente?.nome ?? 'Paciente'}</h1>
            <p className="pagina__descricao">
              Registro simulado com justificativa obrigatória, baseado em protocolo iRECIST e biomarcadores.
            </p>
          </div>
        </header>
        {/* Recomendação gerada pelo gêmeo digital */}
        <Card title="Recomendação do Gêmeo Digital">
          <div className="alerta-paciente">
            <strong>Manter tratamento e confirmar progressão em nova avaliação.</strong>
            <span>
              O padrão sugere possibilidade de pseudoprogressão: estabilidade parcial de biomarcadores e vigor imune preservado.
            </span>
          </div>
        </Card>
        {/* Formulário de justificativa clínica */}
        <Card title="Justificativa clínica obrigatória">
          <Textarea
            label="Descreva a razão clínica da decisão tomada"
            placeholder="Inclua critérios, exames considerados e conduta proposta."
          />
          <div className="acoes-formulario">
            <Button variant="fantasma">Salvar rascunho</Button>
            <Button onClick={() => setConfirmado(true)}>Confirmar e registrar</Button>
          </div>
          {confirmado ? (
            <p className="pagina__descricao">
              Decisão registrada visualmente. A integração real será conectada ao backend depois.
            </p>
          ) : null}
        </Card>
      </div>
    </MainLayout>
  );
}
