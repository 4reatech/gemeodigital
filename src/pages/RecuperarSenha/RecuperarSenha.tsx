import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Input } from '../../components/Input/Input';
import { AuthLayout } from '../../layouts/AuthLayout/AuthLayout';
import { confirmPasswordReset, requestPasswordReset } from '../../utils/authApi';

export function RecuperarSenha() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);

  async function handleSolicitarReset(event: FormEvent) {
    event.preventDefault();
    setErro('');
    setMensagem('');
    setCarregando(true);

    try {
      const resposta = await requestPasswordReset(email);
      setMensagem(resposta.resetToken ? 'Token gerado para ambiente local. Defina uma nova senha abaixo.' : resposta.message);
      if (resposta.resetToken) setToken(resposta.resetToken);
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel solicitar a redefinicao.');
    } finally {
      setCarregando(false);
    }
  }

  async function handleConfirmarReset(event: FormEvent) {
    event.preventDefault();
    setErro('');
    setCarregando(true);

    try {
      await confirmPasswordReset(token, novaSenha);
      navigate('/dashboard');
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Nao foi possivel redefinir a senha.');
    } finally {
      setCarregando(false);
    }
  }

  return (
    <AuthLayout>
      <section className="cartao-autenticacao">
        <div className="pagina">
          <div>
            <p className="pagina__rotulo-superior">Recuperacao de acesso</p>
            <h1 className="pagina__titulo">Redefinir senha</h1>
            <p className="pagina__descricao">Informe seu e-mail institucional para gerar um token local de redefinicao.</p>
          </div>
          <form className="pagina" onSubmit={handleSolicitarReset}>
            <Input label="E-mail institucional" type="email" placeholder="medico@gemeodigital.local" value={email} onChange={(event) => setEmail(event.target.value)} required error={!token ? erro : undefined} />
            <Button type="submit" disabled={carregando}>{carregando ? 'Enviando...' : 'Enviar instrucoes'}</Button>
          </form>
          {mensagem ? <p className="opaco">{mensagem}</p> : null}
          {token ? (
            <form className="pagina" onSubmit={handleConfirmarReset}>
              <Input label="Token de redefinicao" value={token} onChange={(event) => setToken(event.target.value)} required />
              <Input label="Nova senha" type="password" placeholder="Minimo 8 caracteres" minLength={8} value={novaSenha} onChange={(event) => setNovaSenha(event.target.value)} required error={erro} />
              <Button type="submit" disabled={carregando}>{carregando ? 'Redefinindo...' : 'Redefinir e entrar'}</Button>
            </form>
          ) : null}
          <Link className="pagina__rotulo-superior" to="/login">Voltar ao login</Link>
        </div>
      </section>
    </AuthLayout>
  );
}
