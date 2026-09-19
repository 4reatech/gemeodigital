import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Input } from '../../components/Input/Input';
import { AuthLayout } from '../../layouts/AuthLayout/AuthLayout';
import { loginWithHospitalSso, loginWithPassword } from '../../utils/authApi';

export function Login() {
  const navigate = useNavigate();
  const acessoDemonstracao = new URLSearchParams(window.location.search).get('demo') === 'validacao-medica';
  const [erro, setErro] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [carregando, setCarregando] = useState(false);
  const ssoHabilitado = import.meta.env.VITE_ENABLE_SSO === 'true';

  useEffect(() => {
    if (!acessoDemonstracao) return;
    const preencherAcesso = window.setTimeout(() => {
      setEmail('medico1@gemeodigital.local');
      setSenha('Senha123!');
    }, 200);
    return () => window.clearTimeout(preencherAcesso);
  }, [acessoDemonstracao]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setErro('');
    setCarregando(true);

    try {
      await loginWithPassword(email, senha);
      navigate('/dashboard');
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível entrar.');
    } finally {
      setCarregando(false);
    }
  }

  async function handleSso() {
    setErro('');
    setCarregando(true);

    try {
      await loginWithHospitalSso();
      navigate('/dashboard');
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível entrar com SSO.');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <AuthLayout>
      <section className="cartao-autenticacao">
        <div className="abas-autenticacao">
          <Link className="esta-ativo" to="/login">Entrar</Link>
          <Link to="/cadastro">Cadastrar</Link>
        </div>
        <form className="pagina" onSubmit={handleSubmit}>
          {acessoDemonstracao ? (
            <p className="opaco" role="status">
              Acesso de demonstração preenchido. Clique em <strong>Acessar plataforma</strong>.
            </p>
          ) : null}
          <Input
            label="E-mail"
            type="email"
            autoComplete="username"
            placeholder="medico@onconexo.local"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <Input
            label="Senha"
            type="password"
            autoComplete="current-password"
            placeholder="Mínimo 8 caracteres"
            minLength={8}
            value={senha}
            onChange={(event) => setSenha(event.target.value)}
            required
            error={erro}
          />
          <div className="barra-ferramentas" style={{ justifyContent: 'space-between' }}>
            <label className="opaco"><input type="checkbox" /> Manter conectado</label>
            <Link className="pagina__rotulo-superior" to="/recuperar-senha">Esqueci a senha</Link>
          </div>
          <Button type="submit" disabled={carregando}>{carregando ? 'Entrando...' : 'Acessar plataforma'}</Button>
          {ssoHabilitado ? <Button type="button" variant="fantasma" disabled={carregando} onClick={handleSso}>Conta hospitalar (SSO)</Button> : null}
        </form>
      </section>
    </AuthLayout>
  );
}
