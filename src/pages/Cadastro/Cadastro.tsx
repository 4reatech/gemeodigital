import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Input, Select } from '../../components/Input/Input';
import { AuthLayout } from '../../layouts/AuthLayout/AuthLayout';

/* Página de cadastro de novo profissional de saúde */
export function Cadastro() {
  const navigate = useNavigate();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    navigate('/dashboard');
  }

  return (
    <AuthLayout>
      <section className="cartao-autenticacao">
        {/* Abas de alternância — ativa em "Cadastrar" */}
        <div className="abas-autenticacao">
          <Link to="/login">Entrar</Link>
          <Link className="esta-ativo" to="/cadastro">Cadastrar</Link>
        </div>
        <form className="pagina" onSubmit={handleSubmit}>
          <Input label="Nome completo" placeholder="Ex: Dra. Julia Silva" required />
          <div className="grade-formulario">
            <Input label="CRM" placeholder="SP-123456" required />
            <Select label="Especialidade" defaultValue="" required>
              <option value="" disabled>Selecione</option>
              <option>Oncologia Clínica</option>
              <option>Radiologia</option>
              <option>Patologia</option>
            </Select>
          </div>
          <Input label="Hospital / instituição" placeholder="Hospital das Clínicas" />
          <Input label="E-mail institucional" type="email" placeholder="dr@hospital.br" required />
          <Input label="Senha" type="password" placeholder="Mínimo 8 caracteres" minLength={8} required />
          <Button type="submit">Criar conta</Button>
        </form>
      </section>
    </AuthLayout>
  );
}
