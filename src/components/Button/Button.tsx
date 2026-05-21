import type { ButtonHTMLAttributes, ReactNode } from 'react';
import './Button.css';

/* Variantes visuais disponíveis para o botão */
type VarianteBotao = 'primario' | 'secundario' | 'fantasma' | 'perigo';

/* Propriedades aceitas pelo componente Botão */
type PropsBotao = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: VarianteBotao;
  icon?: ReactNode;
};

/* Componente reutilizável de botão com variantes de estilo e ícone opcional */
export function Button({ className = '', variant = 'primario', icon, children, ...props }: PropsBotao) {
  return (
    <button className={`botao botao--${variant} ${className}`.trim()} {...props}>
      {/* Ícone opcional exibido à esquerda do texto */}
      {icon ? <span className="botao__icone">{icon}</span> : null}
      <span>{children}</span>
    </button>
  );
}
