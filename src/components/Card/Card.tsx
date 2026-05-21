import type { ReactNode } from 'react';
import './Card.css';

/* Propriedades aceitas pelo componente Cartão */
type PropsCartao = {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
};

/* Cartão de conteúdo — contêiner com cabeçalho opcional, título, subtítulo e ações */
export function Card({ title, subtitle, actions, children, className = '' }: PropsCartao) {
  return (
    <section className={`cartao ${className}`.trim()}>
      {/* Cabeçalho renderizado somente quando há título ou ações */}
      {(title || actions) ? (
        <header className="cartao__cabecalho">
          <div>
            {title ? <h2 className="cartao__titulo">{title}</h2> : null}
            {subtitle ? <p className="cartao__subtitulo">{subtitle}</p> : null}
          </div>
          {actions ? <div className="cartao__acoes">{actions}</div> : null}
        </header>
      ) : null}
      {children}
    </section>
  );
}
