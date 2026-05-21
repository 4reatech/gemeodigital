import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/Button/Button';
import { Input } from '../../components/Input/Input';
import { AuthLayout } from '../../layouts/AuthLayout/AuthLayout';

/* Página de recuperação de senha — envio de instruções por e-mail */
export function RecuperarSenha() {
  const [enviado, setEnviado] = useState(false);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setEnviado(true);
  }

  return (
    <AuthLayout>
      <section className="cartao-autenticacao">
        <div className="pagina">
          <div>
            <p className="pagina__rotulo-superior">Recuperacao de acesso</p>
            <h1 className="pagina__titulo">Redefinir senha</h1>
            <p className="pagina__descricao">Informe seu e-mail institucional para receber as instrucoes de redefinicao.</p>
          </div>
          <form className="pagina" onSubmit={handleSubmit}>
            <Input label="E-mail institucional" type="email" placeholder="dr@hospital.br" required />
            <Button type="submit">Enviar instrucoes</Button>
          </form>
          {enviado ? <p className="opaco">Mensagem simulada enviada com sucesso.</p> : null}
          <Link className="pagina__rotulo-superior" to="/login">Voltar ao login</Link>
        </div>
      </section>
    </AuthLayout>
  );
}
