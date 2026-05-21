import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { FileUpload } from '../../components/FileUpload/FileUpload';
import { Input, Select } from '../../components/Input/Input';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';

/* Página de cadastro de novo paciente com formulário e upload de documentos */
export function NovoPaciente() {
  const navigate = useNavigate();
  const [salvo, setSalvo] = useState(false);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSalvo(true);
    window.setTimeout(() => navigate('/pacientes'), 650);
  }

  return (
    <MainLayout withSidebar>
      <form className="pagina" onSubmit={handleSubmit}>
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Cadastro clínico</p>
            <h1 className="pagina__titulo">Entrada de dados do paciente</h1>
            <p className="pagina__descricao">
              Formulário visual preparado para futura integração com prontuário e motor de simulação.
            </p>
          </div>
          <Button type="submit">{salvo ? 'Salvando...' : 'Salvar informação'}</Button>
        </header>

        <div className="grade-secoes">
          <Card className="coluna-7" title="Informacoes pessoais">
            <div className="grade-formulario">
              <Input label="Nome completo" placeholder="Victor Lima" required />
              <Input label="E-mail" type="email" placeholder="vl@paciente.com" />
              <Input label="CPF" placeholder="111.222.333-00" />
              <Input label="Idade" type="number" min={0} />
              <Input label="Diagnostico principal" placeholder="CPNPC - Carcinoma pulmonar" />
              <Select label="Estagio" defaultValue="">
                <option value="" disabled>Selecione</option>
                <option>I</option><option>II</option><option>III</option><option>IV</option>
              </Select>
              <Input label="Protocolo de tratamento" placeholder="Pembrolizumabe" />
              <Input label="Data de admissao" type="date" />
            </div>
          </Card>

          <Card className="coluna-5" title="Anexar documentos" subtitle="Upload visual simulado">
            <FileUpload title="Arraste exames ou documentos para ca" />
          </Card>
        </div>
      </form>
    </MainLayout>
  );
}
