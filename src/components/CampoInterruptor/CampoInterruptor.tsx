import './CampoInterruptor.css';

type PropsCampoInterruptor = {
  id: string;
  label: string;
  checked: boolean;
  onChange: (valor: boolean) => void;
  descricao?: string;
};

/* Interruptor acessível para preferências e formulários clínicos */
export function CampoInterruptor({ id, label, checked, onChange, descricao }: PropsCampoInterruptor) {
  return (
    <div className="campo-interruptor">
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-rotulo`}
        aria-describedby={descricao ? `${id}-ajuda` : undefined}
        className={`campo-interruptor__controle ${checked ? 'esta-ligado' : ''}`}
        onClick={() => onChange(!checked)}
      >
        <span className="campo-interruptor__indicador" aria-hidden />
      </button>
      <div className="campo-interruptor__textos">
        <span className="campo-interruptor__rotulo" id={`${id}-rotulo`}>
          {label}
        </span>
        {descricao ? (
          <p className="campo-interruptor__descricao" id={`${id}-ajuda`}>
            {descricao}
          </p>
        ) : null}
      </div>
    </div>
  );
}
