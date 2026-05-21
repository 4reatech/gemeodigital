import { useNavigate } from 'react-router-dom';
import type { Alerta } from '../../types/alerta';
import { Button } from '../Button/Button';
import { StatusBadge } from '../StatusBadge/StatusBadge';
import './AlertCard.css';

/* Propriedades do cartão de alerta */
type PropsCartaoAlerta = {
  alerta: Alerta;
};

/* Cartão de alerta clínico — exibe nível, paciente, variáveis e ações */
export function AlertCard({ alerta }: PropsCartaoAlerta) {
  const navigate = useNavigate();

  return (
    /* Borda lateral colorida indica o nível de criticidade */
    <article className={`cartao-alerta cartao-alerta--${alerta.nivel}`}>
      <header className="cartao-alerta__cabecalho">
        <div>
          {/* Tempo decorrido desde o alerta */}
          <span className="cartao-alerta__tempo">{alerta.tempo}</span>
          <h3>{alerta.titulo}</h3>
          <p>{alerta.paciente}</p>
        </div>
        {/* Emblema de nível do alerta */}
        <StatusBadge status={alerta.nivel === 'informativo' ? 'informativo' : alerta.nivel} />
      </header>

      {/* Descrição detalhada do alerta */}
      <p className="cartao-alerta__descricao">{alerta.descricao}</p>

      {/* Variáveis clínicas monitoradas */}
      <div className="cartao-alerta__variaveis">
        {alerta.variaveis.map((variavel) => (
          <span key={variavel.nome}>
            {variavel.nome}: <strong>{variavel.valor}</strong>
          </span>
        ))}
      </div>

      {/* Ações disponíveis para o alerta */}
      <footer className="cartao-alerta__rodape">
        <Button type="button" onClick={() => navigate(`/pacientes/${alerta.pacienteId}/tomada-decisao`)}>Tomar decisão</Button>
        <Button type="button" variant="fantasma" onClick={() => navigate(`/pacientes/${alerta.pacienteId}`)}>
          Ver paciente
        </Button>
      </footer>
    </article>
  );
}
