import './EmptyState.css';

/* Propriedades do componente EstadoVazio */
type PropsEstadoVazio = {
  title: string;
  description: string;
};

/* Estado vazio — exibido quando uma lista ou seção não possui dados */
export function EmptyState({ title, description }: PropsEstadoVazio) {
  return (
    <div className="estado-vazio">
      {/* Ícone indicativo centralizado */}
      <div className="estado-vazio__icone">+</div>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  );
}
