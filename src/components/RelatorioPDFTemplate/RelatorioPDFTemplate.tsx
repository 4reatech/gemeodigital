import { forwardRef } from 'react';
import type { DadosRelatorio } from '../../types/relatorio';

interface PropsRelatorioPDFTemplate {
  dados: DadosRelatorio;
}

export const RelatorioPDFTemplate = forwardRef<HTMLDivElement, PropsRelatorioPDFTemplate>(
  ({ dados }, ref) => {
    const estiloRaiz: React.CSSProperties = {
      position: 'absolute',
      left: '-9999px',
      top: '0',
      width: '794px',
      padding: '0',
      backgroundColor: '#ffffff',
      fontFamily: 'Arial, Helvetica, sans-serif',
      boxSizing: 'border-box',
      color: '#1a1a2e',
    };

    const estiloSecao: React.CSSProperties = {
      padding: '24px 48px',
      marginBottom: '0',
    };

    const estiloTituloSecao: React.CSSProperties = {
      fontSize: '13px',
      fontWeight: 'bold',
      color: '#0a3d62',
      textTransform: 'uppercase',
      letterSpacing: '0.5px',
      marginBottom: '14px',
      paddingBottom: '6px',
      borderBottom: '1px solid #d0d7e2',
    };

    const estiloParagrafo: React.CSSProperties = {
      fontSize: '12px',
      color: '#1a1a2e',
      lineHeight: '1.7',
      marginBottom: '10px',
      marginTop: '0',
    };

    const estiloLabel: React.CSSProperties = {
      fontSize: '11px',
      color: '#555555',
      marginBottom: '2px',
    };

    const estiloValor: React.CSSProperties = {
      fontSize: '13px',
      fontWeight: 'bold',
      color: '#1a1a2e',
      marginBottom: '12px',
    };

    const estiloItemLista: React.CSSProperties = {
      fontSize: '12px',
      color: '#1a1a2e',
      lineHeight: '1.7',
      marginBottom: '6px',
      paddingLeft: '16px',
      position: 'relative',
    };

    const getCorScoreRisco = (score: number) => {
      if (score > 7) return '#c0392b';
      if (score > 4) return '#e67e22';
      return '#27ae60';
    };

    const getCorRisco = (risco: string) => {
      const lower = risco.toLowerCase();
      if (lower.includes('alto')) return '#c0392b';
      if (lower.includes('medio') || lower.includes('medio')) return '#e67e22';
      return '#27ae60';
    };

    const getTextoRisco = (risco: string) => {
      const lower = risco.toLowerCase();
      if (lower.includes('alto')) return 'Alto';
      if (lower.includes('medio') || lower.includes('medio')) return 'Médio';
      return 'Baixo';
    };

    const assinatura = dados.assinatura;

    return (
      <div ref={ref} style={estiloRaiz}>
        {/* CABEÇALHO */}
        <div style={{ backgroundColor: 'rgba(124, 29, 12, 1)', color: '#ffffff', padding: '24px 48px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '4px' }}>
                Onconexo
              </div>
              <div style={{ fontSize: '13px', opacity: 0.85 }}>
                {dados.titulo}
              </div>
            </div>
            <div style={{ fontSize: '11px', textAlign: 'right' }}>
              Gerado em: {dados.dataGeracao}
            </div>
          </div>
        </div>

        {/* SEÇÃO 1 — Identificação do Caso Simulado */}
        <div data-pdf-section="identificacao" style={estiloSecao}>
          <h2 style={estiloTituloSecao}>Identificação do Caso Simulado</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <p style={estiloLabel}>Nome</p>
              <p style={estiloValor}>{dados.paciente.nome || '—'}</p>
            </div>
            <div>
              <p style={estiloLabel}>ID</p>
              <p style={estiloValor}>{dados.paciente.id || '—'}</p>
            </div>
            <div>
              <p style={estiloLabel}>Diagnóstico</p>
              <p style={estiloValor}>{dados.paciente.diagnostico || '—'}</p>
            </div>
            <div>
              <p style={estiloLabel}>Estágio</p>
              <p style={estiloValor}>{dados.paciente.estagio || '—'}</p>
            </div>
            <div style={{ gridColumn: 'span 2' }}>
              <p style={estiloLabel}>Protocolo atual</p>
              <p style={estiloValor}>{dados.paciente.protocoloAtual || '—'}</p>
            </div>
            <div style={{ gridColumn: 'span 2' }}>
              <p style={estiloLabel}>Score de risco</p>
              <div style={{ 
                display: 'inline-block', 
                padding: '4px 12px', 
                borderRadius: '4px', 
                backgroundColor: getCorScoreRisco(dados.paciente.scoreRisco), 
                color: '#ffffff', 
                fontWeight: 'bold', 
                fontSize: '13px' 
              }}>
                {dados.paciente.scoreRisco}
              </div>
            </div>
            <div>
              <p style={estiloLabel}>Idade</p>
              <p style={estiloValor}>{dados.paciente.idade ? `${dados.paciente.idade} anos` : '—'}</p>
            </div>
            <div>
              <p style={estiloLabel}>CPF</p>
              <p style={estiloValor}>{dados.paciente.cpf || '—'}</p>
            </div>
            <div>
              <p style={estiloLabel}>Intenção terapêutica</p>
              <p style={estiloValor}>{dados.paciente.intencaoTerapeutica || '—'}</p>
            </div>
            <div>
              <p style={estiloLabel}>Linha de tratamento</p>
              <p style={estiloValor}>{dados.paciente.linhaTratamento || '—'}</p>
            </div>
            <div>
              <p style={estiloLabel}>BSA</p>
              <p style={estiloValor}>{dados.paciente.bsa != null ? `${dados.paciente.bsa.toFixed(2)} m²` : '—'}</p>
            </div>
            <div>
              <p style={estiloLabel}>CrCl</p>
              <p style={estiloValor}>{dados.paciente.crcl != null ? `${dados.paciente.crcl.toFixed(1)} mL/min` : '—'}</p>
            </div>
          </div>
        </div>

        {/* SEÇÃO 2 — Contexto Oncológico Considerado */}
        <div data-pdf-section="contexto" style={estiloSecao}>
          <h2 style={estiloTituloSecao}>Contexto Oncológico Considerado</h2>
          <p style={estiloParagrafo}>{dados.contextoOncologico.descricao || '—'}</p>
          <p style={estiloParagrafo}>{dados.contextoOncologico.objetivo || '—'}</p>
          <p style={estiloParagrafo}>{dados.contextoOncologico.resumoSimulacao || '—'}</p>
          <div style={{ display: 'flex', gap: '16px', marginTop: '16px' }}>
            <div style={{ 
              flex: 1, 
              padding: '20px', 
              backgroundColor: '#f0f4f8', 
              border: '1px solid #d0d7e2', 
              borderRadius: '8px', 
              textAlign: 'center' 
            }}>
              <p style={{ fontSize: '11px', color: '#555', margin: '0 0 8px 0' }}>Resposta clínica estimada</p>
              <p style={{ fontSize: '28px', fontWeight: 'bold', color: '#0a3d62', margin: '0' }}>
                {dados.contextoOncologico.respostaClinicaEstimada}%
              </p>
            </div>
            <div style={{ 
              padding: '20px', 
              backgroundColor: '#f0f4f8', 
              border: '1px solid #d0d7e2', 
              borderRadius: '8px', 
              textAlign: 'center' 
            }}>
              <p style={{ fontSize: '11px', color: '#555', margin: '0 0 8px 0' }}>Toxicidade estimada</p>
              <p style={{ fontSize: '28px', fontWeight: 'bold', color: '#0a3d62', margin: '0' }}>
                {dados.contextoOncologico.toxicidadeEstimada}%
              </p>
            </div>
            <div style={{ 
              flex: 1, 
              padding: '20px', 
              backgroundColor: '#f0f4f8', 
              border: '1px solid #d0d7e2', 
              borderRadius: '8px', 
              textAlign: 'center' 
            }}>
              <p style={{ fontSize: '11px', color: '#555', margin: '0 0 8px 0' }}>Risco de interação</p>
              <p style={{ fontSize: '16px', fontWeight: 'bold', color: getCorRisco(dados.contextoOncologico.riscoInteracao), margin: '0' }}>
                {getTextoRisco(dados.contextoOncologico.riscoInteracao)}
              </p>
            </div>
          </div>
        </div>

        {/* SEÇÃO 3 — Itens Aplicados ao Onconexo */}
        <div data-pdf-section="itens" style={estiloSecao}>
          <h2 style={estiloTituloSecao}>Itens Aplicados ao Onconexo</h2>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ backgroundColor: 'rgba(124, 29, 12, 1)', color: '#ffffff' }}>
                  <th style={{ padding: '12px 16px', textAlign: 'left', border: '1px solid #d0d7e2' }}>Item</th>
                  <th style={{ padding: '12px 16px', textAlign: 'left', border: '1px solid #d0d7e2' }}>Categoria</th>
                  <th style={{ padding: '12px 16px', textAlign: 'left', border: '1px solid #d0d7e2' }}>Risco</th>
                  <th style={{ padding: '12px 16px', textAlign: 'left', border: '1px solid #d0d7e2' }}>Biomarcadores</th>
                </tr>
              </thead>
              <tbody>
                {dados.itensAplicados.map((item, i) => (
                  <tr key={i} style={{ backgroundColor: i % 2 === 0 ? '#ffffff' : '#f8f9fb' }}>
                    <td style={{ padding: '12px 16px', border: '1px solid #d0d7e2' }}>{item.item}</td>
                    <td style={{ padding: '12px 16px', border: '1px solid #d0d7e2' }}>{item.categoria}</td>
                    <td style={{ padding: '12px 16px', border: '1px solid #d0d7e2' }}>
                      <span style={{ 
                        display: 'inline-block', 
                        padding: '2px 8px', 
                        borderRadius: '4px', 
                        backgroundColor: getCorRisco(item.risco), 
                        color: '#ffffff', 
                        fontWeight: 'bold', 
                        fontSize: '11px' 
                      }}>
                        {getTextoRisco(item.risco)}
                      </span>
                    </td>
                    <td style={{ padding: '12px 16px', border: '1px solid #d0d7e2' }}>{item.biomarcadores}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* SEÇÃO 4 — Racional dos Tratamentos */}
        <div data-pdf-section="racional" style={estiloSecao}>
          <h2 style={estiloTituloSecao}>Racional dos Tratamentos</h2>
          <p style={estiloParagrafo}>{dados.racionalTratamentos.tipoTerapia || '—'}</p>
          <p style={estiloParagrafo}>{dados.racionalTratamentos.objetivo || '—'}</p>
          <div style={{ marginTop: '16px' }}>
            {dados.racionalTratamentos.detalhes.map((item, i) => (
              <div key={i} style={{ marginBottom: '16px', paddingBottom: '16px', borderBottom: i < dados.racionalTratamentos.detalhes.length - 1 ? '1px solid #d0d7e2' : 'none' }}>
                <p style={{ fontSize: '13px', fontWeight: 'bold', color: '#0a3d62', marginBottom: '8px', marginTop: '0' }}>
                  {item.nome}
                </p>
                <p style={estiloParagrafo}><strong>Indicação:</strong> {item.indicacao}</p>
                <p style={estiloParagrafo}><strong>Tempo de efeito:</strong> {item.tempoEfeito}</p>
                <p style={estiloParagrafo}><strong>Indicação simulada:</strong> {item.indicacaoSimulada}</p>
              </div>
            ))}
          </div>
        </div>

        {/* SEÇÃO 5 — Interpretação Mecanística */}
        <div data-pdf-section="mecanistica" style={{ 
          ...estiloSecao, 
          backgroundColor: '#fafbfd', 
          borderLeft: '4px solid #0a3d62', 
          paddingLeft: '44px' 
        }}>
          <h2 style={estiloTituloSecao}>Interpretação Mecanística</h2>
          <p style={estiloParagrafo}>{dados.interpretacaoMecanistica.analise || '—'}</p>
          <p style={estiloParagrafo}>{dados.interpretacaoMecanistica.curvaDias || '—'}</p>
        </div>

        {/* SEÇÃO 6 — Interações, Toxicidade e Segurança */}
        <div data-pdf-section="seguranca" style={estiloSecao}>
          <h2 style={estiloTituloSecao}>Interações, Toxicidade e Segurança</h2>
          <div style={{ marginBottom: '16px' }}>
            <span style={{ 
              display: 'inline-block', 
              padding: '4px 12px', 
              borderRadius: '4px', 
              backgroundColor: getCorRisco(dados.seguranca.nivelInteracao), 
              color: '#ffffff', 
              fontWeight: 'bold', 
              fontSize: '13px' 
            }}>
              Nível de interação: {getTextoRisco(dados.seguranca.nivelInteracao)}
            </span>
          </div>
          <p style={estiloParagrafo}>{dados.seguranca.descricaoInteracao || '—'}</p>
          <p style={estiloParagrafo}>{dados.seguranca.alertaMonitoramento || '—'}</p>
          <p style={estiloParagrafo}>{dados.seguranca.resumoToxicidade || '—'}</p>
        </div>

        {/* SEÇÃO 7 — Biomarcadores e Monitoramento Sugerido */}
        <div data-pdf-section="biomarcadores" style={estiloSecao}>
          <h2 style={estiloTituloSecao}>Biomarcadores e Monitoramento Sugerido</h2>
          <div style={{ marginBottom: '16px' }}>
            {dados.biomarcadores.itens.map((item, i) => (
              <div key={i} style={estiloItemLista}>
                <span style={{ position: 'absolute', left: 0 }}>•</span>
                {item}
              </div>
            ))}
          </div>
          <p style={estiloParagrafo}>{dados.biomarcadores.raciocinoEspecifico || '—'}</p>
          <p style={estiloParagrafo}>{dados.biomarcadores.alertaProgressao || '—'}</p>
          <p style={estiloParagrafo}>{dados.biomarcadores.leituraModelo || '—'}</p>
        </div>

        {dados.simulacaoClinica && (
          <>
            <div data-pdf-section="tratamento-simulado" style={estiloSecao}>
              <h2 style={estiloTituloSecao}>Análise do Tratamento Simulado</h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                <div style={{ padding: '14px', backgroundColor: '#f0f4f8', border: '1px solid #d0d7e2', borderRadius: '6px' }}>
                  <p style={estiloLabel}>Benefício esperado ajustado</p>
                  <p style={{ ...estiloValor, color: '#1f8f4d', fontSize: '22px' }}>{dados.simulacaoClinica.beneficio}%</p>
                </div>
                <div style={{ padding: '14px', backgroundColor: '#f0f4f8', border: '1px solid #d0d7e2', borderRadius: '6px' }}>
                  <p style={estiloLabel}>Risco de toxicidade</p>
                  <p style={{ ...estiloValor, color: getCorRisco(dados.simulacaoClinica.toxicidade >= 68 ? 'alto' : dados.simulacaoClinica.toxicidade >= 38 ? 'medio' : 'baixo'), fontSize: '22px' }}>{dados.simulacaoClinica.toxicidade}%</p>
                </div>
                <div style={{ padding: '14px', backgroundColor: '#f0f4f8', border: '1px solid #d0d7e2', borderRadius: '6px' }}>
                  <p style={estiloLabel}>Confiança do modelo</p>
                  <p style={estiloValor}>{dados.simulacaoClinica.confiancaModelo || 'Parcial'}</p>
                </div>
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', marginBottom: '14px' }}>
                <tbody>
                  <tr>
                    <td style={{ padding: '10px', border: '1px solid #d0d7e2', fontWeight: 'bold' }}>ORR literatura</td>
                    <td style={{ padding: '10px', border: '1px solid #d0d7e2' }}>{dados.simulacaoClinica.orrLiteratura != null ? `${dados.simulacaoClinica.orrLiteratura}%` : 'Não disponível'}</td>
                    <td style={{ padding: '10px', border: '1px solid #d0d7e2', fontWeight: 'bold' }}>PFS mediano</td>
                    <td style={{ padding: '10px', border: '1px solid #d0d7e2' }}>{dados.simulacaoClinica.pfsMedianoMeses != null ? `${dados.simulacaoClinica.pfsMedianoMeses} meses` : 'Não disponível'}</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '10px', border: '1px solid #d0d7e2', fontWeight: 'bold' }}>OS referência</td>
                    <td style={{ padding: '10px', border: '1px solid #d0d7e2' }}>{dados.simulacaoClinica.osMedianoMeses != null ? `${dados.simulacaoClinica.osMedianoMeses} meses` : 'Não disponível'}</td>
                    <td style={{ padding: '10px', border: '1px solid #d0d7e2', fontWeight: 'bold' }}>Janela terapêutica</td>
                    <td style={{ padding: '10px', border: '1px solid #d0d7e2' }}>{dados.simulacaoClinica.janelaTerapeutica}</td>
                  </tr>
                </tbody>
              </table>
              <p style={estiloParagrafo}><strong>Modelo utilizado:</strong> {dados.simulacaoClinica.modelo}</p>
              <p style={estiloParagrafo}><strong>Parâmetros individualizados:</strong> {dados.simulacaoClinica.parametrosIndividualizados.length ? dados.simulacaoClinica.parametrosIndividualizados.join(', ') : 'Nenhum parâmetro individualizado informado.'}</p>
              <p style={estiloParagrafo}><strong>Parâmetros estimados:</strong> {dados.simulacaoClinica.parametrosEstimados.length ? dados.simulacaoClinica.parametrosEstimados.join(', ') : 'Sem estimativas pendentes informadas.'}</p>
              {dados.simulacaoClinica.pseudoprogressao && (
                <div style={{ marginTop: '10px', border: '1px solid #bfdbfe', borderRadius: '8px', background: '#eff6ff', padding: '10px' }}>
                  <p style={estiloParagrafo}>
                    <strong>Pseudoprogressao:</strong> {dados.simulacaoClinica.pseudoprogressao.classificacao}
                    {' '}| PPI {dados.simulacaoClinica.pseudoprogressao.indice ?? 'não calculado'}/100
                    {' '}| confiança {dados.simulacaoClinica.pseudoprogressao.confianca}.
                  </p>
                  <p style={estiloParagrafo}>
                    Tumor viavel estimado: {dados.simulacaoClinica.pseudoprogressao.volumeTumoralViavel ?? 'não disponível'} cm³;
                    {' '}massa inflamatoria: {dados.simulacaoClinica.pseudoprogressao.volumeInflamatorio ?? 'não disponível'} cm³;
                    {' '}volume observado: {dados.simulacaoClinica.pseudoprogressao.volumeObservado ?? 'não disponível'} cm³.
                  </p>
                  <p style={estiloParagrafo}>{dados.simulacaoClinica.pseudoprogressao.justificativa}</p>
                </div>
              )}
            </div>

            <div data-pdf-section="projecao-tumoral" style={estiloSecao}>
              <h2 style={estiloTituloSecao}>Projeção Tumoral e Trajetória</h2>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', marginBottom: '14px' }}>
                <thead>
                  <tr style={{ backgroundColor: 'rgba(124, 29, 12, 1)', color: '#ffffff' }}>
                    <th style={{ padding: '10px', border: '1px solid #d0d7e2', textAlign: 'left' }}>Marco</th>
                    <th style={{ padding: '10px', border: '1px solid #d0d7e2', textAlign: 'left' }}>Volume p50</th>
                    <th style={{ padding: '10px', border: '1px solid #d0d7e2', textAlign: 'left' }}>Variação</th>
                  </tr>
                </thead>
                <tbody>
                  {dados.simulacaoClinica.projecao90d.map((item, i) => (
                    <tr key={item.label} style={{ backgroundColor: i % 2 === 0 ? '#ffffff' : '#f8f9fb' }}>
                      <td style={{ padding: '10px', border: '1px solid #d0d7e2' }}>{item.label}</td>
                      <td style={{ padding: '10px', border: '1px solid #d0d7e2' }}>{item.volume != null ? `${item.volume} cm³` : '—'}</td>
                      <td style={{ padding: '10px', border: '1px solid #d0d7e2' }}>{item.deltaPercent != null ? `${item.deltaPercent > 0 ? '+' : ''}${item.deltaPercent}%` : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {dados.simulacaoClinica.comparativo90d && (
                <p style={estiloParagrafo}>
                  <strong>Comparativo 90 dias:</strong>{' '}
                  sem tratamento {dados.simulacaoClinica.comparativo90d.semTratamento90d ?? '—'} cm³
                  {dados.simulacaoClinica.comparativo90d.variacaoSemTratamento != null ? ` (${dados.simulacaoClinica.comparativo90d.variacaoSemTratamento > 0 ? '+' : ''}${dados.simulacaoClinica.comparativo90d.variacaoSemTratamento}%)` : ''};
                  {' '}com tratamento {dados.simulacaoClinica.comparativo90d.comTratamento90d ?? '—'} cm³
                  {dados.simulacaoClinica.comparativo90d.variacaoComTratamento != null ? ` (${dados.simulacaoClinica.comparativo90d.variacaoComTratamento > 0 ? '+' : ''}${dados.simulacaoClinica.comparativo90d.variacaoComTratamento}%)` : ''}.
                  {' '}Ganho projetado: {dados.simulacaoClinica.comparativo90d.ganhoCm3 ?? '—'} cm³.
                </p>
              )}
            </div>

            <div data-pdf-section="toxicidade-orgaos" style={estiloSecao}>
              <h2 style={estiloTituloSecao}>Avaliação de Toxicidade por Órgão</h2>
              <p style={estiloParagrafo}>
                <strong>Órgãos/sistemas em risco:</strong>{' '}
                {dados.simulacaoClinica.orgaosRisco.length ? dados.simulacaoClinica.orgaosRisco.join(', ') : 'Nenhum órgão crítico calculado.'}
              </p>
              <p style={estiloParagrafo}>
                <strong>Monitoramento recomendado:</strong>{' '}
                {dados.simulacaoClinica.monitoramento.length ? dados.simulacaoClinica.monitoramento.join(', ') : 'Monitoramento clínico e laboratorial conforme protocolo.'}
              </p>
              <p style={estiloParagrafo}>
                A interpretação de toxicidade combina risco basal do protocolo, função renal/hepática disponível, número de agentes e interação farmacológica simulada. Os resultados indicam necessidade de revisão clínica, não ordem automática de conduta.
              </p>
            </div>

            <div data-pdf-section="narrativa-ia" style={estiloSecao}>
              <h2 style={estiloTituloSecao}>Interpretação Clínica Assistida por IA</h2>
              <p style={estiloParagrafo}>{dados.simulacaoClinica.narrativaClinica || 'Narrativa clínica ainda não disponível.'}</p>
              <p style={{ ...estiloParagrafo, fontSize: '11px', color: '#666', fontStyle: 'italic' }}>
                Aviso: esta narrativa foi gerada ou complementada a partir dos cálculos do Onconexo. Não substitui avaliação clínica; o oncologista responsável deve validar todas as interpretações antes de decisão terapêutica.
              </p>
            </div>
          </>
        )}

        {/* SEÇÃO 8 — Recomendação Simulada */}
        <div data-pdf-section="recomendacao" style={{ 
          ...estiloSecao, 
          backgroundColor: '#fff8e1', 
          border: '2px solid #f0a500', 
          borderRadius: '8px', 
          margin: '0 48px 0 48px', 
          padding: '24px' 
        }}>
          <h2 style={estiloTituloSecao}>Recomendação Simulada</h2>
          <p style={{ ...estiloParagrafo, fontWeight: 'bold' }}>{dados.recomendacao.condutaImediata || '—'}</p>
          <p style={estiloParagrafo}>{dados.recomendacao.notaDivergencia || '—'}</p>
        </div>

        {/* SEÇÃO 9 — Limites do Modelo */}
        <div data-pdf-section="limites" style={{ 
          ...estiloSecao, 
          backgroundColor: '#f5f5f5', 
          borderLeft: '3px solid #ccc', 
          paddingLeft: '45px', 
          marginTop: '32px' 
        }}>
          <h2 style={estiloTituloSecao}>Limites do Modelo</h2>
          <p style={{ 
            fontSize: '11px', 
            color: '#888', 
            lineHeight: '1.7', 
            margin: '0', 
            fontStyle: 'italic' 
          }}>
            {dados.limitesModelo || '—'}
          </p>
        </div>

        <div data-pdf-section="assinatura" style={estiloSecao}>
          <h2 style={estiloTituloSecao}>Assinatura do Médico Responsável</h2>
          <div style={{ height: '58px', borderBottom: '1px solid #1a1a2e', margin: '18px 0 10px' }} />
          <p style={{ ...estiloParagrafo, fontWeight: 'bold', marginBottom: '2px' }}>
            {assinatura?.medicoNome || 'Médico responsável'}
          </p>
          <p style={estiloParagrafo}>
            {assinatura?.crm || 'CRM não informado'} | {assinatura?.especialidade || 'Especialidade não informada'}
            {assinatura?.instituicao ? ` | ${assinatura.instituicao}` : ''}
          </p>
          <p style={estiloParagrafo}>
            Gerado em {assinatura?.dataHoraExtenso || dados.dataGeracao}.
          </p>
          <p style={{ ...estiloParagrafo, fontSize: '10px', color: '#666' }}>
            Este relatório foi gerado pela plataforma Onconexo como ferramenta computacional de suporte à decisão clínica oncológica. Os resultados apresentados são baseados em modelos matemáticos e não substituem a avaliação clínica presencial, o julgamento médico individualizado, nem as diretrizes de prática clínica vigentes. O médico signatário é o responsável pelas decisões terapêuticas tomadas com base neste documento.
          </p>
          <p style={{ ...estiloParagrafo, fontSize: '10px', color: '#555', fontFamily: 'monospace' }}>
            Autenticidade: {assinatura?.codigoAutenticidade || 'ONC-PENDENTE'}
          </p>
        </div>

        {/* RODAPÉ */}
        <div style={{ padding: '24px 48px', borderTop: '1px solid #d0d7e2', marginTop: '0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: '10px', color: '#aaa' }}>
              Documento gerado automaticamente pelo Onconexo<br />
              {dados.baseConceitual}
            </div>
            <div style={{ fontSize: '10px', color: '#aaa' }}>
              Página {dados.paginaAtual} de {dados.totalPaginas}
            </div>
          </div>
        </div>
      </div>
    );
  }
);

RelatorioPDFTemplate.displayName = 'RelatorioPDFTemplate';


