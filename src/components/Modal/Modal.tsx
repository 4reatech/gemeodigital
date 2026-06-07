import type { ReactNode } from 'react';
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import './Modal.css';

type PropsJanelaModal = {
  title: string;
  description?: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
};

/* Janela modal com overlay, foco inicial, tecla Escape e scroll bloqueado no body */
export function Modal({ title, description, open, onClose, children, footer }: PropsJanelaModal) {
  const dialogRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  const tituloId = useId();
  const descricaoId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;

    const anteriorOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    function aoPressionarTecla(event: KeyboardEvent) {
      if (event.key === 'Escape') onCloseRef.current();
    }

    window.addEventListener('keydown', aoPressionarTecla);

    const anteriorFoco = document.activeElement as HTMLElement | null;
    window.setTimeout(() => dialogRef.current?.focus(), 0);

    return () => {
      document.body.style.overflow = anteriorOverflow;
      window.removeEventListener('keydown', aoPressionarTecla);
      anteriorFoco?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  const conteudo = (
    /* Sobreposição — clique fora fecha o modal */
    <div
      className="sobreposicao-modal sobreposicao-modal--visivel"
      role="presentation"
      onClick={onClose}
    >
      <section
        ref={dialogRef}
        className="janela-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={tituloId}
        aria-describedby={description ? descricaoId : undefined}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <button className="janela-modal__fechar" type="button" onClick={onClose} aria-label="Fechar modal">
          ×
        </button>
        <h2 className="janela-modal__titulo" id={tituloId}>
          {title}
        </h2>
        {description ? (
          <p className="janela-modal__descricao" id={descricaoId}>
            {description}
          </p>
        ) : null}
        <div className="janela-modal__corpo">{children}</div>
        {footer ? <footer className="janela-modal__rodape">{footer}</footer> : null}
      </section>
    </div>
  );

  return createPortal(conteudo, document.body);
}
