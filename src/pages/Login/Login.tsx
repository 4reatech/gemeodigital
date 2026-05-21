import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Input } from '../../components/Input/Input';
import { AuthLayout } from '../../layouts/AuthLayout/AuthLayout';

/* Página de login — formulário de acesso à plataforma */
export function Login() {
  const navigate = useNavigate();
  const [erro, setErro] = useState('');

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErro('');
    window.setTimeout(() => navigate('/dashboard'), 350);
  }

  return (
    <AuthLayout>
      <section className="cartao-autenticacao">
        {/* Abas de alternância entre login e cadastro */}
        <div className="abas-autenticacao">
          <Link className="esta-ativo" to="/login">Entrar</Link>
          <Link to="/cadastro">Cadastrar</Link>
        </div>
        <form className="pagina" onSubmit={handleSubmit}>
          <Input label="E-mail / CRM" placeholder="dr@hospital.br ou CRM SP 123456" required />
          <Input label="Senha" type="password" placeholder="Mínimo 8 caracteres" minLength={8} required error={erro} />
          <div className="barra-ferramentas" style={{ justifyContent: 'space-between' }}>
            <label className="opaco"><input type="checkbox" /> Manter conectado</label>
            <Link className="pagina__rotulo-superior" to="/recuperar-senha">Esqueci a senha</Link>
          </div>
          <Button type="submit">Acessar plataforma</Button>
          <Button type="button" variant="fantasma" onClick={() => setErro('Login simulado: use qualquer credencial válida.')}>Conta hospitalar (SSO)</Button>
        </form>
      </section>
    </AuthLayout>
  );
}
