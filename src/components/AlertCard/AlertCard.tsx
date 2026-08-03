import { useNavigate } from 'react-router-dom';
import type { Alerta } from '../../types/alerta';
import { Button } from '../Button/Button';
import { StatusBadge } from '../StatusBadge/StatusBadge';
import './AlertCard.css';

type PropsCartaoAlerta = {
  alerta: Alerta;
};

export function AlertCard({ alerta }: PropsCartaoAlerta) {
  const navigate = useNavigate();

  return (
    <article className={`cartao-alerta cartao-alerta--${alerta.nivel}`}>
      <header className="cartao-alerta__cabecalho">
        <div>
          <span className="cartao-alerta__tempo">{alerta.tempo}</span>
          <h3>{alerta.titulo}</h3>
          <p>{alerta.paciente}</p>
        </div>
        <StatusBadge status={alerta.nivel === 'informativo' ? 'informativo' : alerta.nivel} />
      </header>

      <div className="cartao-alerta__resumo">
        <div>
          <span>Motivo</span>
          <strong>{alerta.dadoGerador || alerta.descricao}</strong>
        </div>
        <div>
          <span>Exame</span>
          <strong>{alerta.exame || 'Documento clínico relacionado'}</strong>
        </div>
        <div>
          <span>Ação sugerida</span>
          <strong>{alerta.revisar || alerta.recomendacao}</strong>
        </div>
      </div>

      <details className="cartao-alerta__detalhes">
        <summary>Detalhes clínicos</summary>
        <p className="cartao-alerta__descricao">{alerta.descricao}</p>
        <div className="cartao-alerta__rastreabilidade" aria-label="Rastreabilidade do alerta">
          <div>
            <span>Biomarcador</span>
            <strong>{alerta.biomarcador || 'Não disponível'}</strong>
          </div>
          <div>
            <span>Tendência</span>
            <strong>{alerta.tendencia || 'Não disponível'}</strong>
          </div>
          <div>
            <span>Origem</span>
            <strong>{alerta.origem || 'Motor de alertas clínicos'}</strong>
          </div>
        </div>

        {alerta.variaveis.length ? (
          <div className="cartao-alerta__variaveis">
            {alerta.variaveis.map((variavel) => (
              <span key={variavel.nome}>
                {variavel.nome}: <strong>{variavel.valor}</strong>
              </span>
            ))}
          </div>
        ) : null}
      </details>

      <footer className="cartao-alerta__rodape">
        <Button type="button" variant="fantasma" onClick={() => navigate(`/pacientes/${alerta.pacienteId}`)}>
          Abrir paciente
        </Button>
      </footer>
    </article>
  );
}
