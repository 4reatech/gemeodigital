import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import './AuthLayout.css';

/* Propriedades do layout de autenticação */
type PropsLayoutAutenticacao = {
  children: ReactNode;
};

/* Layout de autenticação — centraliza o formulário de login/cadastro na tela */
export function AuthLayout({ children }: PropsLayoutAutenticacao) {
  return (
    <main className="layout-autenticacao">
      {/* Logo clicável que retorna à página inicial */}
      <Link className="layout-autenticacao__marca" to="/">Gêmeo <span>Digital</span></Link>
      {children}
    </main>
  );
}
