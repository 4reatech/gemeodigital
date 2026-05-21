import './Tabs.css';

/* Item individual de aba */
type ItemAba = {
  id: string;
  label: string;
};

/* Propriedades aceitas pelo componente ListaAbas */
type PropsListaAbas = {
  tabs: ItemAba[];
  active: string;
  onChange: (id: string) => void;
};

/* Barra de abas horizontais com indicador de aba ativa */
export function Tabs({ tabs, active, onChange }: PropsListaAbas) {
  return (
    <div className="lista-abas" role="tablist">
      {tabs.map((aba) => (
        /* Cada botão representa uma aba — recebe classe "esta-ativo" quando selecionada */
        <button
          key={aba.id}
          className={`lista-abas__item ${active === aba.id ? 'esta-ativo' : ''}`}
          type="button"
          onClick={() => onChange(aba.id)}
        >
          {aba.label}
        </button>
      ))}
    </div>
  );
}
