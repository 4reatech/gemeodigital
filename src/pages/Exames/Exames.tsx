import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { FileUpload } from '../../components/FileUpload/FileUpload';
import { StatusBadge } from '../../components/StatusBadge/StatusBadge';
import { Table } from '../../components/Table/Table';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { mockExames } from '../../data/mockExames';
import type { Exame } from '../../types/exame';

/* Página de exames — tabela de documentos e upload rápido */
export function Exames() {
  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Documentos clínicos</p>
            <h1 className="pagina__titulo">Exames</h1>
            <p className="pagina__descricao">
              Central simulada para imagens, exames laboratoriais, laudos e insumos do gêmeo digital.
            </p>
          </div>
          <Button>Enviar exame</Button>
        </header>
        <div className="grade-secoes">
          <Card className="coluna-8" title="Exames recentes">
            <Table<Exame>
              data={mockExames}
              getRowKey={(exame) => exame.id}
              columns={[
                { key: 'nome', header: 'Exame', render: (exame) => exame.nome },
                { key: 'paciente', header: 'Paciente', render: (exame) => exame.paciente },
                { key: 'tipo', header: 'Tipo', render: (exame) => exame.tipo },
                { key: 'data', header: 'Data', render: (exame) => `${exame.data} - ${exame.ciclo}` },
                { key: 'status', header: 'Status', render: (exame) => <StatusBadge status={exame.status} /> },
              ]}
            />
          </Card>
          <Card className="coluna-4" title="Upload rápido">
            <FileUpload title="Enviar novo exame" />
          </Card>
        </div>
      </div>
    </MainLayout>
  );
}
