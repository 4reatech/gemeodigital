import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { Textarea } from '../../components/Input/Input';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { getPacienteById } from '../../data/mockPacientes';

/* PÃ¡gina de tomada de decisÃ£o clÃ­nica com justificativa obrigatÃ³ria */
export function TomadaDecisao() {
  const { id } = useParams();
  const paciente = getPacienteById(id);
  const [confirmado, setConfirmado] = useState(false);

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">DecisÃ£o clÃ­nica</p>
            <h1 className="pagina__titulo">Tomada de decisÃ£o â€” {paciente?.nome ?? 'Paciente'}</h1>
            <p className="pagina__descricao">
              Registro simulado com justificativa obrigatÃ³ria, baseado em protocolo iRECIST e biomarcadores.
            </p>
          </div>
        </header>
        {/* RecomendaÃ§Ã£o gerada pelo Onconexo */}
        <Card title="RecomendaÃ§Ã£o do Onconexo">
          <div className="alerta-paciente">
            <strong>Manter tratamento e confirmar progressÃ£o em nova avaliaÃ§Ã£o.</strong>
            <span>
              O padrÃ£o sugere possibilidade de pseudoprogressÃ£o: estabilidade parcial de biomarcadores e vigor imune preservado.
            </span>
          </div>
        </Card>
        {/* FormulÃ¡rio de justificativa clÃ­nica */}
        <Card title="Justificativa clÃ­nica obrigatÃ³ria">
          <Textarea
            label="Descreva a razÃ£o clÃ­nica da decisÃ£o tomada"
            placeholder="Inclua critÃ©rios, exames considerados e conduta proposta."
          />
          <div className="acoes-formulario">
            <Button variant="fantasma">Salvar rascunho</Button>
            <Button onClick={() => setConfirmado(true)}>Confirmar e registrar</Button>
          </div>
          {confirmado ? (
            <p className="pagina__descricao">
              DecisÃ£o registrada visualmente. A integraÃ§Ã£o real serÃ¡ conectada ao backend depois.
            </p>
          ) : null}
        </Card>
      </div>
    </MainLayout>
  );
}


