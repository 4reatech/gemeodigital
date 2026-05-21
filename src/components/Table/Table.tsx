import type { ReactNode } from 'react';
import './Table.css';

/* Definição de uma coluna da tabela */
type Coluna<T> = {
  key: string;
  header: string;
  render: (item: T) => ReactNode;
};

/* Propriedades aceitas pela TabelaDados */
type PropsTabelaDados<T> = {
  columns: Array<Coluna<T>>;
  data: T[];
  getRowKey: (item: T) => string;
};

/* Tabela de dados genérica com rolagem horizontal em telas pequenas */
export function Table<T>({ columns, data, getRowKey }: PropsTabelaDados<T>) {
  return (
    /* Invólucro com rolagem horizontal para tabelas largas */
    <div className="envoltorio-tabela">
      <table className="tabela-dados">
        <thead>
          {/* Cabeçalho com nomes das colunas */}
          <tr>{columns.map((coluna) => <th key={coluna.key}>{coluna.header}</th>)}</tr>
        </thead>
        <tbody>
          {/* Linhas de dados renderizadas dinamicamente */}
          {data.map((item) => (
            <tr key={getRowKey(item)}>
              {columns.map((coluna) => <td key={coluna.key}>{coluna.render(item)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
