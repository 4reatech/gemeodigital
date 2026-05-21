import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import './Input.css';

/* Propriedades comuns a todos os campos de formulário */
type PropsCampo = {
  label: string;
  error?: string;
};

/* Campo de entrada de texto simples */
export function Input({ label, error, className = '', ...props }: PropsCampo & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={`campo ${className}`.trim()}>
      {/* Rótulo visível acima do campo */}
      <span className="campo__rotulo">{label}</span>
      <input className="campo__controle" {...props} />
      {/* Mensagem de erro exibida abaixo quando inválido */}
      {error ? <span className="campo__erro">{error}</span> : null}
    </label>
  );
}

/* Campo de seleção (dropdown) */
export function Select({ label, error, className = '', children, ...props }: PropsCampo & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <label className={`campo ${className}`.trim()}>
      <span className="campo__rotulo">{label}</span>
      <select className="campo__controle" {...props}>{children}</select>
      {error ? <span className="campo__erro">{error}</span> : null}
    </label>
  );
}

/* Campo de texto longo (área de texto) */
export function Textarea({ label, error, className = '', ...props }: PropsCampo & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <label className={`campo ${className}`.trim()}>
      <span className="campo__rotulo">{label}</span>
      <textarea className="campo__controle campo__controle--area-texto" {...props} />
      {error ? <span className="campo__erro">{error}</span> : null}
    </label>
  );
}
