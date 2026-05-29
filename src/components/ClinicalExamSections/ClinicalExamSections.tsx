import type { SecaoDigitalizada } from '../../utils/clinicalDocument';
import type { LinhaComparacaoExame } from '../../utils/examComparison';
import './ClinicalExamSections.css';

type Props = {
  secoes: SecaoDigitalizada[];
  comparacoes?: LinhaComparacaoExame[];
  documentoAnteriorNome?: string | null;
};

function rotuloVariacao(linha: LinhaComparacaoExame) {
  if (linha.direcao === 'novo') return 'Novo';
  if (linha.direcao === 'sem_anterior' || linha.variacaoPercentual === null) return '—';
  if (linha.direcao === 'estavel') return 'Estável';
  const sinal = linha.direcao === 'subiu' ? '+' : '';
  return `${sinal}${linha.variacaoPercentual.toFixed(0)}%`;
}

function classeVariacao(direcao: LinhaComparacaoExame['direcao']) {
  if (direcao === 'subiu') return 'variacao--subiu';
  if (direcao === 'desceu') return 'variacao--desceu';
  if (direcao === 'estavel') return 'variacao--estavel';
  if (direcao === 'novo') return 'variacao--novo';
  return '';
}

export function ClinicalExamSections({ secoes, comparacoes = [], documentoAnteriorNome }: Props) {
  if (!secoes.length) {
    return <p className="clinical-exam-sections__vazio">Nenhuma seção estruturada neste documento.</p>;
  }

  const comparacoesPorCodigo = comparacoes.reduce<Record<string, LinhaComparacaoExame[]>>((acc, linha) => {
    const chave = linha.exameCodigo;
    if (!acc[chave]) acc[chave] = [];
    acc[chave].push(linha);
    return acc;
  }, {});

  return (
    <div className="clinical-exam-sections">
      {comparacoes.length && documentoAnteriorNome ? (
        <div className="clinical-exam-sections__comparacao-cabecalho">
          <h4>Comparação com exame anterior</h4>
          <p className="opaco">Referência: {documentoAnteriorNome}</p>
        </div>
      ) : null}

      {secoes.map((secao) => {
        const linhasComparacao = comparacoesPorCodigo[secao.codigo] || comparacoes.filter((l) =>
          secao.itens.some((item) => item.nome === l.biomarcador),
        );

        return (
          <section key={secao.codigo} className="clinical-exam-sections__card">
            <header className="clinical-exam-sections__card-header">
              <div>
                <strong>{secao.nome}</strong>
                <span className="clinical-exam-sections__categoria">{secao.categoria}</span>
              </div>
            </header>

            <div className="clinical-exam-sections__table-wrap">
              <table className="clinical-exam-sections__table">
                <thead>
                  <tr>
                    <th>Parâmetro</th>
                    <th>Resultado</th>
                    <th>Unidade</th>
                    <th>Referência</th>
                    <th>Status</th>
                    {comparacoes.length ? <th>Vs. anterior</th> : null}
                  </tr>
                </thead>
                <tbody>
                  {secao.itens.map((item, index) => {
                    const comp = linhasComparacao.find((l) => l.biomarcador === item.nome);
                    return (
                      <tr key={`${secao.codigo}-${index}`} className={item.critico ? 'linha--critica' : ''}>
                        <td>{item.nome}</td>
                        <td className="celula-valor">{item.valor}</td>
                        <td>{item.unidade || '—'}</td>
                        <td>{item.referencia || '—'}</td>
                        <td>
                          {item.status ? (
                            <span className={`status-pill status-pill--${(item.status || '').toLowerCase()}`}>
                              {item.status}
                            </span>
                          ) : '—'}
                        </td>
                        {comparacoes.length ? (
                          <td>
                            {comp ? (
                              <div className={`variacao-celula ${classeVariacao(comp.direcao)}`}>
                                <span>{rotuloVariacao(comp)}</span>
                                {comp.valorAnterior !== '—' ? (
                                  <small>{comp.valorAnterior}{comp.unidade ? ` ${comp.unidade}` : ''}</small>
                                ) : null}
                              </div>
                            ) : (
                              '—'
                            )}
                          </td>
                        ) : null}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}
