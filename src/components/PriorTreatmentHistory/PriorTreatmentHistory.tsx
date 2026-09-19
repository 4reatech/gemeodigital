import { Button } from '../Button/Button';
import { Input, Select, Textarea } from '../Input/Input';
import type { TratamentoAnterior } from '../../types/paciente';
import './PriorTreatmentHistory.css';

type PropsHistoricoTratamento = {
  tratamentos: TratamentoAnterior[];
  minimoEsperado: number;
  onChange: (tratamentos: TratamentoAnterior[]) => void;
};

const MELHORES_RESPOSTAS = [
  'Resposta completa',
  'Resposta parcial',
  'Doença estável',
  'Progressão da doença',
  'Não avaliada',
  'Não informada',
];

const MOTIVOS_ENCERRAMENTO = [
  'Progressão',
  'Toxicidade inaceitável',
  'Resposta insuficiente',
  'Tratamento concluído',
  'Preferência do paciente',
  'Mudança de estratégia clínica',
  'Outro',
];

function atualizarTratamento(
  tratamentos: TratamentoAnterior[],
  indice: number,
  campo: keyof TratamentoAnterior,
  valor: string | number | undefined,
) {
  return tratamentos.map((tratamento, itemIndice) => (
    itemIndice === indice ? { ...tratamento, [campo]: valor } : tratamento
  ));
}

export function PriorTreatmentHistory({ tratamentos, minimoEsperado, onChange }: PropsHistoricoTratamento) {
  function adicionarLinha() {
    onChange([
      ...tratamentos,
      {
        linha: tratamentos.length + 1,
        protocolo: '',
        motivoEncerramento: '',
      },
    ]);
  }

  function removerLinha(indice: number) {
    onChange(
      tratamentos
        .filter((_, itemIndice) => itemIndice !== indice)
        .map((tratamento, itemIndice) => ({ ...tratamento, linha: itemIndice + 1 })),
    );
  }

  return (
    <section className="historico-terapeutico" aria-labelledby="historico-terapeutico-titulo">
      <header className="historico-terapeutico__cabecalho">
        <div>
          <h3 id="historico-terapeutico-titulo">Tratamentos sistêmicos anteriores</h3>
          <p>
            Registre cada linha separadamente. Para a linha atual, são esperados pelo menos {minimoEsperado}{' '}
            {minimoEsperado === 1 ? 'tratamento anterior' : 'tratamentos anteriores'}.
          </p>
        </div>
        <Button type="button" variant="fantasma" onClick={adicionarLinha}>+ Adicionar linha</Button>
      </header>

      {tratamentos.length === 0 ? (
        <div className="historico-terapeutico__vazio">
          Nenhum tratamento anterior registrado. Você pode salvar o paciente, mas a simulação continuará bloqueada até completar o histórico.
        </div>
      ) : null}

      <div className="historico-terapeutico__lista">
        {tratamentos.map((tratamento, indice) => (
          <article className="historico-terapeutico__linha" key={`linha-${indice + 1}`}>
            <header>
              <div>
                <span>Linha anterior {indice + 1}</span>
                <strong>{tratamento.protocolo.trim() || 'Protocolo ainda não informado'}</strong>
              </div>
              <button
                type="button"
                className="historico-terapeutico__remover"
                onClick={() => removerLinha(indice)}
                aria-label={`Remover linha anterior ${indice + 1}`}
                title="Remover esta linha"
              >
                ×
              </button>
            </header>

            <div className="historico-terapeutico__grade">
              <Input
                className="historico-terapeutico__protocolo"
                label="Protocolo ou agentes"
                placeholder="Ex.: carboplatina + paclitaxel"
                value={tratamento.protocolo}
                onChange={(event) => onChange(atualizarTratamento(tratamentos, indice, 'protocolo', event.target.value))}
              />
              <Input
                label="Início"
                type="date"
                value={tratamento.dataInicio || ''}
                onChange={(event) => onChange(atualizarTratamento(tratamentos, indice, 'dataInicio', event.target.value))}
              />
              <Input
                label="Término"
                type="date"
                min={tratamento.dataInicio || undefined}
                value={tratamento.dataFim || ''}
                onChange={(event) => onChange(atualizarTratamento(tratamentos, indice, 'dataFim', event.target.value))}
              />
              <Input
                label="Ciclos"
                type="number"
                min={1}
                value={tratamento.ciclos || ''}
                onChange={(event) => onChange(atualizarTratamento(
                  tratamentos,
                  indice,
                  'ciclos',
                  event.target.value ? Number(event.target.value) : undefined,
                ))}
              />
              <Select
                label="Melhor resposta observada"
                value={tratamento.melhorResposta || ''}
                onChange={(event) => onChange(atualizarTratamento(tratamentos, indice, 'melhorResposta', event.target.value))}
              >
                <option value="">Selecione</option>
                {MELHORES_RESPOSTAS.map((resposta) => <option key={resposta}>{resposta}</option>)}
              </Select>
              <Select
                label="Motivo do encerramento"
                value={tratamento.motivoEncerramento}
                onChange={(event) => onChange(atualizarTratamento(tratamentos, indice, 'motivoEncerramento', event.target.value))}
              >
                <option value="">Selecione</option>
                {MOTIVOS_ENCERRAMENTO.map((motivo) => <option key={motivo}>{motivo}</option>)}
              </Select>
              <Textarea
                className="historico-terapeutico__toxicidade"
                label="Toxicidade relevante ou sequela"
                placeholder="Ex.: neuropatia periférica grau 2; nenhuma toxicidade persistente"
                value={tratamento.toxicidadeRelevante || ''}
                onChange={(event) => onChange(atualizarTratamento(tratamentos, indice, 'toxicidadeRelevante', event.target.value))}
              />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
