import { forwardRef } from 'react';
import type { DadosRelatorio } from '../../types/relatorio';
import type { SimulationDistribution } from '../../types/simulacao';

interface PropsRelatorioPDFTemplate {
  dados: DadosRelatorio;
}

function formatarNumero(valor: number | null | undefined, maximoCasas = 2) {
  if (valor == null || !Number.isFinite(Number(valor))) return 'Não disponível';
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: maximoCasas }).format(Number(valor));
}

function formatarValorComUnidade(valor: number | null | undefined, unidade: string) {
  const separador = unidade === '%' || unidade === '/100' ? '' : ' ';
  return `${formatarNumero(valor)}${separador}${unidade}`;
}

function formatarDistribuicao(distribuicao?: SimulationDistribution | null) {
  if (!distribuicao || distribuicao.expected == null) return 'Não disponível';
  const unidade = distribuicao.unit === 'cm3' ? 'cm³' : distribuicao.unit;
  return `Esperado ${formatarValorComUnidade(distribuicao.expected, unidade)}; IC95% ${formatarValorComUnidade(distribuicao.ci95.lower, unidade)} a ${formatarValorComUnidade(distribuicao.ci95.upper, unidade)}; P10/P50/P90 ${formatarNumero(distribuicao.percentiles.p10)}/${formatarNumero(distribuicao.percentiles.p50)}/${formatarNumero(distribuicao.percentiles.p90)}.`;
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
                OncoNexo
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

        {/* RESUMO EXECUTIVO */}
        {dados.resumoExecutivo ? (
          <div data-pdf-section="resumo-executivo" style={estiloSecao}>
            <h2 style={estiloTituloSecao}>Resumo Executivo</h2>
            <p style={estiloParagrafo}>{dados.resumoExecutivo.resumo || 'Não disponível'}</p>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '12px' }}>
              <div style={{ border: '1px solid #d0d7e2', borderRadius: '8px', padding: '12px', backgroundColor: '#f8fafc' }}>
                <p style={estiloLabel}>Hipótese simulada</p>
                <p style={estiloValor}>{dados.resumoExecutivo.hipoteseSimulada || 'Não disponível'}</p>
              </div>
              <div style={{ border: '1px solid #d0d7e2', borderRadius: '8px', padding: '12px', backgroundColor: '#f8fafc' }}>
                <p style={estiloLabel}>Nível de incerteza</p>
                <p style={estiloValor}>{dados.resumoExecutivo.incerteza || 'Não disponível'}</p>
              </div>
              <div style={{ border: '1px solid #d0d7e2', borderRadius: '8px', padding: '12px', backgroundColor: '#f8fafc' }}>
                <p style={estiloLabel}>Contraste volumétrico modelado</p>
                <p style={estiloValor}>{dados.resumoExecutivo.beneficioPotencial || 'Não disponível'}</p>
              </div>
              <div style={{ border: '1px solid #d0d7e2', borderRadius: '8px', padding: '12px', backgroundColor: '#f8fafc' }}>
                <p style={estiloLabel}>Risco de toxicidade</p>
                <p style={estiloValor}>{dados.resumoExecutivo.riscoToxicidade || 'Não disponível'}</p>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginTop: '14px' }}>
              <div>
                <p style={estiloLabel}>Dados usados</p>
                <ul style={{ margin: '6px 0 0', paddingLeft: '18px' }}>
                  {dados.resumoExecutivo.dadosUsados.length
                    ? dados.resumoExecutivo.dadosUsados.map((item) => <li key={item} style={estiloItemLista}>{item}</li>)
                    : <li style={estiloItemLista}>Não disponível</li>}
                </ul>
              </div>
              <div>
                <p style={estiloLabel}>Limitações principais</p>
                <ul style={{ margin: '6px 0 0', paddingLeft: '18px' }}>
                  {dados.resumoExecutivo.limitacoes.length
                    ? dados.resumoExecutivo.limitacoes.map((item) => <li key={item} style={estiloItemLista}>{item}</li>)
                    : <li style={estiloItemLista}>Não disponível</li>}
                </ul>
              </div>
            </div>
          </div>
        ) : null}

        {/* SEÇÃO 1 — Identificação do Caso Simulado */}
        <div data-pdf-section="identificacao" style={estiloSecao}>
          <h2 style={estiloTituloSecao}>Identificação do Caso Simulado</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
            <div>
              <p style={estiloLabel}>Nome</p>
              <p style={estiloValor}>{dados.paciente.nome || 'Não informado'}</p>
            </div>
            <div>
              <p style={estiloLabel}>ID</p>
              <p style={estiloValor}>{dados.paciente.id || 'Não informado'}</p>
            </div>
            <div>
              <p style={estiloLabel}>Diagnóstico</p>
              <p style={estiloValor}>{dados.paciente.diagnostico || 'Não informado'}</p>
            </div>
            <div>
              <p style={estiloLabel}>Estágio</p>
              <p style={estiloValor}>{dados.paciente.estagio || 'Não informado'}</p>
            </div>
            <div style={{ gridColumn: 'span 2' }}>
              <p style={estiloLabel}>Protocolo atual</p>
              <p style={estiloValor}>{dados.paciente.protocoloAtual || 'Não informado'}</p>
            </div>
            <div style={{ gridColumn: 'span 2' }}>
              <p style={estiloLabel}>Escore interno de alerta (não validado)</p>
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
              <p style={estiloValor}>{dados.paciente.idade ? `${dados.paciente.idade} anos` : 'Não informado'}</p>
            </div>
            <div>
              <p style={estiloLabel}>CPF</p>
              <p style={estiloValor}>{dados.paciente.cpf || 'Não informado'}</p>
            </div>
            <div>
              <p style={estiloLabel}>Intenção terapêutica</p>
              <p style={estiloValor}>{dados.paciente.intencaoTerapeutica || 'Não informado'}</p>
            </div>
            <div>
              <p style={estiloLabel}>Linha de tratamento</p>
              <p style={estiloValor}>{dados.paciente.linhaTratamento || 'Não informado'}</p>
            </div>
            <div>
              <p style={estiloLabel}>BSA</p>
              <p style={estiloValor}>{dados.paciente.bsa != null ? `${formatarNumero(dados.paciente.bsa)} m²` : 'Não disponível'}</p>
            </div>
            <div>
              <p style={estiloLabel}>CrCl</p>
              <p style={estiloValor}>{dados.paciente.crcl != null ? `${formatarNumero(dados.paciente.crcl, 1)} mL/min` : 'Não disponível'}</p>
            </div>
          </div>
        </div>

        {dados.interpretacaoPaciente ? (
          <div data-pdf-section="interpretacao-paciente" style={{ ...estiloSecao, backgroundColor: '#f7fbff', borderLeft: '4px solid #0a3d62', paddingLeft: '44px' }}>
            <h2 style={estiloTituloSecao}>Leitura Clínica Específica deste Paciente</h2>
            <p style={{ ...estiloParagrafo, fontSize: '13px', fontWeight: 'bold' }}>{dados.interpretacaoPaciente.sinteseClinica}</p>
            <p style={estiloParagrafo}>{dados.interpretacaoPaciente.leituraComparativa}</p>
            <div style={{ marginTop: '12px', padding: '12px', border: '1px solid #bfdbfe', borderRadius: '6px', backgroundColor: '#eff6ff' }}>
              <p style={{ ...estiloParagrafo, marginBottom: 0 }}><strong>Como interpretar o percentual:</strong> {dados.interpretacaoPaciente.explicacaoPercentual}</p>
            </div>
            {dados.interpretacaoPaciente.alertasInterpretacao.length ? (
              <ul style={{ margin: '12px 0 0', paddingLeft: '18px' }}>
                {dados.interpretacaoPaciente.alertasInterpretacao.map((item) => <li key={item} style={estiloItemLista}>{item}</li>)}
              </ul>
            ) : null}
          </div>
        ) : null}

        {/* SEÇÃO 2 — Contexto Oncológico Considerado */}
        <div data-pdf-section="contexto" style={estiloSecao}>
          <h2 style={estiloTituloSecao}>Contexto Oncológico Considerado</h2>
          <p style={estiloParagrafo}>{dados.contextoOncologico.descricao || 'Não disponível'}</p>
          <p style={estiloParagrafo}>{dados.contextoOncologico.objetivo || 'Não disponível'}</p>
          <p style={estiloParagrafo}>{dados.contextoOncologico.resumoSimulacao || 'Não disponível'}</p>
          <div style={{ display: 'flex', gap: '16px', marginTop: '16px' }}>
            <div style={{ 
              flex: 1, 
              padding: '20px', 
              backgroundColor: '#f0f4f8', 
              border: '1px solid #d0d7e2', 
              borderRadius: '8px', 
              textAlign: 'center' 
            }}>
              <p style={{ fontSize: '11px', color: '#555', margin: '0 0 8px 0' }}>Diferença de volume (sem − com) em 90 dias</p>
              <p style={{ fontSize: '28px', fontWeight: 'bold', color: '#0a3d62', margin: '0' }}>
                {formatarNumero(dados.simulacaoClinica?.comparativo90d?.ganhoCm3)} cm³
              </p>
              <p style={{ fontSize: '10px', color: '#555', margin: '6px 0 0' }}>Contraste normalizado: {formatarNumero(dados.contextoOncologico.diferencaVolumeModelada)}%</p>
            </div>
            <div style={{ 
              padding: '20px', 
              backgroundColor: '#f0f4f8', 
              border: '1px solid #d0d7e2', 
              borderRadius: '8px', 
              textAlign: 'center' 
            }}>
              <p style={{ fontSize: '11px', color: '#555', margin: '0 0 8px 0' }}>Escore interno de toxicidade</p>
              <p style={{ fontSize: '28px', fontWeight: 'bold', color: '#0a3d62', margin: '0' }}>
                {formatarNumero(dados.contextoOncologico.escoreToxicidade)}/100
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

        {/* SEÇÃO 3 — Cenários Aplicados ao Gêmeo Digital */}
        <div data-pdf-section="itens" style={estiloSecao}>
          <h2 style={estiloTituloSecao}>Cenários Aplicados ao Gêmeo Digital</h2>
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
          <p style={estiloParagrafo}>{dados.racionalTratamentos.tipoTerapia || 'Não disponível'}</p>
          <p style={estiloParagrafo}>{dados.racionalTratamentos.objetivo || 'Não disponível'}</p>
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
          <p style={estiloParagrafo}>{dados.interpretacaoMecanistica.analise || 'Não disponível'}</p>
          <p style={estiloParagrafo}>{dados.interpretacaoMecanistica.curvaDias || 'Não disponível'}</p>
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
          <p style={estiloParagrafo}>{dados.seguranca.descricaoInteracao || 'Não disponível'}</p>
          <p style={estiloParagrafo}>{dados.seguranca.alertaMonitoramento || 'Não disponível'}</p>
          <p style={estiloParagrafo}>{dados.seguranca.resumoToxicidade || 'Não disponível'}</p>
        </div>

        {/* SEÇÃO 7 — Biomarcadores e Monitoramento Sugerido */}
        <div data-pdf-section="biomarcadores" style={estiloSecao}>
          <h2 style={estiloTituloSecao}>Biomarcadores e Pontos de Monitoramento</h2>
          <div style={{ marginBottom: '16px' }}>
            {dados.biomarcadores.itens.map((item, i) => (
              <div key={i} style={estiloItemLista}>
                <span style={{ position: 'absolute', left: 0 }}>•</span>
                {item}
              </div>
            ))}
          </div>
          <p style={estiloParagrafo}>{dados.biomarcadores.raciocinoEspecifico || 'Não disponível'}</p>
          <p style={estiloParagrafo}>{dados.biomarcadores.alertaProgressao || 'Não disponível'}</p>
          <p style={estiloParagrafo}>{dados.biomarcadores.leituraModelo || 'Não disponível'}</p>
        </div>

        {dados.simulacaoClinica && (
          <>
            <div style={{ padding: 0 }}>
              <div data-pdf-section="tratamento-simulado-resumo" style={estiloSecao}>
                <h2 style={estiloTituloSecao}>Análise do Tratamento Simulado</h2>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px', marginBottom: '14px' }}>
                <div style={{ padding: '14px', backgroundColor: '#f0f4f8', border: '1px solid #d0d7e2', borderRadius: '6px' }}>
                  <p style={estiloLabel}>Diferença de volume (sem − com)</p>
                  <p style={{ ...estiloValor, color: '#0a3d62', fontSize: '22px' }}>{formatarNumero(dados.simulacaoClinica.comparativo90d?.ganhoCm3)} cm³</p>
                  <p style={{ ...estiloLabel, marginBottom: 0 }}>Contraste normalizado: {formatarNumero(dados.simulacaoClinica.beneficio)}%</p>
                </div>
                <div style={{ padding: '14px', backgroundColor: '#f0f4f8', border: '1px solid #d0d7e2', borderRadius: '6px' }}>
                  <p style={estiloLabel}>Escore interno de toxicidade</p>
                  <p style={{ ...estiloValor, color: getCorRisco(dados.simulacaoClinica.toxicidade >= 68 ? 'alto' : dados.simulacaoClinica.toxicidade >= 38 ? 'medio' : 'baixo'), fontSize: '22px' }}>{formatarNumero(dados.simulacaoClinica.toxicidade)}/100</p>
                </div>
                <div style={{ padding: '14px', backgroundColor: '#f0f4f8', border: '1px solid #d0d7e2', borderRadius: '6px' }}>
                  <p style={estiloLabel}>Confiança de dados/modelo</p>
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
                    <td style={{ padding: '10px', border: '1px solid #d0d7e2', fontWeight: 'bold' }}>Comparação exploratória</td>
                    <td style={{ padding: '10px', border: '1px solid #d0d7e2' }}>{dados.simulacaoClinica.janelaTerapeutica}</td>
                  </tr>
                </tbody>
              </table>
              <p style={estiloParagrafo}><strong>Evidência de literatura:</strong> {dados.simulacaoClinica.literatureEvidenceNote || 'Não disponível'}</p>
              <p style={estiloParagrafo}><strong>Conclusão da comparação modelada:</strong> {dados.simulacaoClinica.comparacaoTerapeuticaStatus || 'Não disponível'}</p>
              <p style={estiloParagrafo}><strong>Definição da diferença volumétrica:</strong> {dados.simulacaoClinica.beneficioDefinicao || 'Não disponível'}</p>
              <p style={estiloParagrafo}><strong>Definição do escore de toxicidade:</strong> {dados.simulacaoClinica.toxicidadeDefinicao || 'Não disponível'}</p>
                <p style={estiloParagrafo}><strong>Interpretação da confiança:</strong> {dados.simulacaoClinica.confiancaInterpretacao || 'Não disponível'}</p>
              </div>
              <div data-pdf-section="incerteza-parametros" style={estiloSecao}>
                <h2 style={estiloTituloSecao}>Incerteza e Parâmetros do Modelo</h2>
              {dados.simulacaoClinica.distribuicoes ? (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', marginBottom: '14px' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#e8eef5' }}>
                      <th style={{ padding: '8px', border: '1px solid #d0d7e2', textAlign: 'left' }}>Resultado probabilístico</th>
                      <th style={{ padding: '8px', border: '1px solid #d0d7e2', textAlign: 'left' }}>Valor esperado, IC95% e percentis</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      ['Tumor viável modelado', dados.simulacaoClinica.distribuicoes.tumorViavel],
                      ['Massa inflamatória modelada', dados.simulacaoClinica.distribuicoes.massaInflamatoria],
                      ['Volume observado modelado', dados.simulacaoClinica.distribuicoes.volumeObservado],
                      ['Escore interno de toxicidade', dados.simulacaoClinica.distribuicoes.toxicidade],
                      ['Diferença volumétrica modelada vs. referência', dados.simulacaoClinica.distribuicoes.beneficioTerapeutico],
                      ['PPI', dados.simulacaoClinica.distribuicoes.ppi],
                    ].map(([label, distribution]) => (
                      <tr key={String(label)}>
                        <td style={{ padding: '8px', border: '1px solid #d0d7e2', fontWeight: 'bold' }}>{String(label)}</td>
                        <td style={{ padding: '8px', border: '1px solid #d0d7e2' }}>{formatarDistribuicao(distribution as SimulationDistribution | null | undefined)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : null}
              <p style={estiloParagrafo}><strong>Modelo utilizado:</strong> {dados.simulacaoClinica.modelo}</p>
              <p style={estiloParagrafo}><strong>Parâmetros individualizados:</strong> {dados.simulacaoClinica.parametrosIndividualizados.length ? dados.simulacaoClinica.parametrosIndividualizados.join(', ') : 'Nenhum parâmetro individualizado informado.'}</p>
                <p style={estiloParagrafo}><strong>Parâmetros estimados:</strong> {dados.simulacaoClinica.parametrosEstimados.length ? dados.simulacaoClinica.parametrosEstimados.join(', ') : 'Sem estimativas pendentes informadas.'}</p>
              </div>
              <div data-pdf-section="pseudoprogressao-auditoria" style={estiloSecao}>
                <h2 style={estiloTituloSecao}>Pseudoprogressão e Auditoria Técnica</h2>
              {dados.simulacaoClinica.pseudoprogressao && (
                <div style={{ marginTop: '10px', border: '1px solid #bfdbfe', borderRadius: '8px', background: '#eff6ff', padding: '10px' }}>
                  <p style={estiloParagrafo}>
                    <strong>Avaliação exploratória de pseudoprogressão:</strong> {dados.simulacaoClinica.pseudoprogressao.classificacao}
                    {dados.simulacaoClinica.pseudoprogressao.aplicavel
                      ? ` | PPI ${formatarNumero(dados.simulacaoClinica.pseudoprogressao.indice)}/100 | confiança ${dados.simulacaoClinica.pseudoprogressao.confianca}.`
                      : ''}
                  </p>
                  <p style={estiloParagrafo}>
                    Tumor viável modelado: {formatarNumero(dados.simulacaoClinica.pseudoprogressao.volumeTumoralViavel)} cm³;
                    {' '}massa inflamatória modelada: {formatarNumero(dados.simulacaoClinica.pseudoprogressao.volumeInflamatorio)} cm³;
                    {' '}volume observado modelado: {formatarNumero(dados.simulacaoClinica.pseudoprogressao.volumeObservado)} cm³.
                  </p>
                  <p style={estiloParagrafo}>{dados.simulacaoClinica.pseudoprogressao.justificativa}</p>
                </div>
              )}
              {dados.simulacaoClinica.auditoria ? (
                <div style={{ marginTop: '10px', border: '1px solid #d0d7e2', borderRadius: '6px', padding: '10px', background: '#f8fafc' }}>
                  <p style={estiloParagrafo}><strong>Auditoria automática de consistência técnica (não validação clínica):</strong> {dados.simulacaoClinica.auditoria.status}</p>
                  <p style={estiloParagrafo}><strong>Motor:</strong> {dados.simulacaoClinica.auditoria.engineVersion} | <strong>Seed:</strong> {dados.simulacaoClinica.auditoria.seed}</p>
                  <p style={{ ...estiloParagrafo, fontSize: '9px', wordBreak: 'break-all' }}><strong>Fingerprint:</strong> {dados.simulacaoClinica.auditoria.fingerprint}</p>
                  <p style={{ ...estiloParagrafo, fontSize: '9px', wordBreak: 'break-all' }}><strong>Checksum:</strong> {dados.simulacaoClinica.auditoria.checksum}</p>
                </div>
                ) : null}
              </div>
            </div>

            <div data-pdf-section="projecao-tumoral" style={estiloSecao}>
              <h2 style={estiloTituloSecao}>Trajetória Volumétrica Modelada</h2>
              <p style={estiloParagrafo}>{dados.simulacaoClinica.volumeMetodologia || 'Não disponível'}</p>
              <p style={estiloParagrafo}><strong>Contrafactual sem tratamento:</strong> {dados.simulacaoClinica.contrafactualMetodo || 'Não disponível'}</p>
              <p style={estiloParagrafo}>RECIST 1.1 requer revisão das lesões-alvo, lesões não-alvo e novas lesões. Em imunoterapia, eventual iUPD pode exigir confirmação radiológica em 4-8 semanas se houver estabilidade clínica; este modelo não determina iCPD.</p>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px', marginBottom: '14px' }}>
                <thead>
                  <tr style={{ backgroundColor: 'rgba(124, 29, 12, 1)', color: '#ffffff' }}>
                    <th style={{ padding: '10px', border: '1px solid #d0d7e2', textAlign: 'left' }}>Marco</th>
                    <th style={{ padding: '10px', border: '1px solid #d0d7e2', textAlign: 'left' }}>Volume modelado p50</th>
                    <th style={{ padding: '10px', border: '1px solid #d0d7e2', textAlign: 'left' }}>Variação</th>
                  </tr>
                </thead>
                <tbody>
                  {dados.simulacaoClinica.projecao90d.map((item, i) => (
                    <tr key={item.label} style={{ backgroundColor: i % 2 === 0 ? '#ffffff' : '#f8f9fb' }}>
                      <td style={{ padding: '10px', border: '1px solid #d0d7e2' }}>{item.label}</td>
                      <td style={{ padding: '10px', border: '1px solid #d0d7e2' }}>{item.volume != null ? `${formatarNumero(item.volume)} cm³` : 'Não disponível'}</td>
                      <td style={{ padding: '10px', border: '1px solid #d0d7e2' }}>{item.deltaPercent != null ? `${item.deltaPercent > 0 ? '+' : ''}${formatarNumero(item.deltaPercent)}%` : 'Não disponível'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {dados.simulacaoClinica.comparativo90d && (
                <p style={estiloParagrafo}>
                  <strong>Comparativo 90 dias:</strong>{' '}
                  sem tratamento {formatarNumero(dados.simulacaoClinica.comparativo90d.semTratamento90d)} cm³
                  {dados.simulacaoClinica.comparativo90d.variacaoSemTratamento != null ? ` (${dados.simulacaoClinica.comparativo90d.variacaoSemTratamento > 0 ? '+' : ''}${formatarNumero(dados.simulacaoClinica.comparativo90d.variacaoSemTratamento)}%)` : ''};
                  {' '}com tratamento {formatarNumero(dados.simulacaoClinica.comparativo90d.comTratamento90d)} cm³
                  {dados.simulacaoClinica.comparativo90d.variacaoComTratamento != null ? ` (${dados.simulacaoClinica.comparativo90d.variacaoComTratamento > 0 ? '+' : ''}${formatarNumero(dados.simulacaoClinica.comparativo90d.variacaoComTratamento)}%)` : ''}.
                  {' '}Diferença de volume modelada (sem tratamento menos com tratamento): {formatarNumero(dados.simulacaoClinica.comparativo90d.ganhoCm3)} cm³.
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
                <strong>Pontos de monitoramento para revisão clínica:</strong>{' '}
                {dados.simulacaoClinica.monitoramento.length ? dados.simulacaoClinica.monitoramento.join(', ') : 'Monitoramento clínico e laboratorial conforme protocolo.'}
              </p>
              <p style={estiloParagrafo}>
                A interpretação de toxicidade combina risco basal do protocolo, função renal/hepática disponível, número de agentes e interação farmacológica simulada. Os resultados indicam necessidade de revisão clínica, não ordem automática de conduta.
              </p>
            </div>

            {dados.interpretacaoPaciente ? (
              <div data-pdf-section="revisao-individual" style={estiloSecao}>
                <h2 style={estiloTituloSecao}>Checklist para Discussão Clínica</h2>
                <p style={estiloParagrafo}>Os itens abaixo foram montados a partir dos dados e resultados deste paciente:</p>
                <ul style={{ margin: '8px 0 0', paddingLeft: '18px' }}>
                  {dados.interpretacaoPaciente.pontosParaRevisao.map((item) => <li key={item} style={estiloItemLista}>{item}</li>)}
                </ul>
              </div>
            ) : null}
          </>
        )}

        {/* SEÇÃO 8 - Pontos para revisão clínica */}
        <div data-pdf-section="pontos-revisao" style={{
          ...estiloSecao,
          backgroundColor: '#fff8e1',
          border: '2px solid #f0a500',
          borderRadius: '8px',
          margin: '0 48px 0 48px',
          padding: '24px' 
        }}>
          <h2 style={estiloTituloSecao}>Pontos para Revisão Clínica</h2>
          {dados.interpretacaoPaciente?.pontosParaRevisao.length ? (
            <ul style={{ margin: '0', paddingLeft: '18px' }}>
              {dados.interpretacaoPaciente.pontosParaRevisao.map((item) => <li key={item} style={estiloItemLista}>{item}</li>)}
            </ul>
          ) : <p style={{ ...estiloParagrafo, fontWeight: 'bold' }}>{dados.recomendacao.condutaImediata || 'Não disponível'}</p>}
          <p style={estiloParagrafo}>{dados.recomendacao.notaDivergencia || 'Não disponível'}</p>
        </div>

        <div data-pdf-section="referencias" style={estiloSecao}>
          <h2 style={estiloTituloSecao}>Referências Metodológicas para Interpretação</h2>
          <p style={estiloParagrafo}>
            RECIST Working Group. RECIST 1.1: https://recist.eortc.org/recist-1-1/
          </p>
          <p style={estiloParagrafo}>
            Seymour L et al. iRECIST: guidelines for response criteria for use in trials testing immunotherapeutics. Lancet Oncology, 2017. DOI: 10.1016/S1470-2045(17)30074-8.
          </p>
          <p style={estiloParagrafo}>
            As referências orientam a leitura radiológica. Elas não validam o motor matemático, o PPI ou o escore interno de toxicidade do OncoNexo.
          </p>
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
            {dados.limitesModelo || 'Não disponível'}
          </p>
        </div>

        <div data-pdf-section="validacao-medica" style={estiloSecao}>
          <h2 style={estiloTituloSecao}>Checklist de Revisão Médica Presencial</h2>
          <p style={estiloParagrafo}>
            A auditoria técnica não equivale à validação clínica. O profissional responsável deve marcar cada item após conferir diretamente prontuário, exames e contexto assistencial.
          </p>
          {(dados.checklistValidacaoMedica || []).map((item) => (
            <div key={item} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start', margin: '9px 0', fontSize: '11px', lineHeight: '1.45' }}>
              <span aria-hidden="true" style={{ width: '14px', height: '14px', border: '1px solid #1a1a2e', flex: '0 0 14px', marginTop: '1px' }} />
              <span>{item}</span>
            </div>
          ))}
          <p style={{ ...estiloParagrafo, marginTop: '18px' }}><strong>Decisão final do profissional:</strong> ( ) Aceitar como apoio &nbsp; ( ) Rejeitar &nbsp; ( ) Solicitar novos dados</p>
          <p style={estiloParagrafo}><strong>Observações:</strong> ____________________________________________________________________</p>
        </div>

        <div data-pdf-section="assinatura" style={estiloSecao}>
          <h2 style={estiloTituloSecao}>Assinatura do Médico Responsável</h2>
          <div style={{ height: '72px', borderBottom: '1px solid #1a1a2e', margin: '18px 0 10px' }} />
          <p style={{ ...estiloParagrafo, fontSize: '10px', textAlign: 'center', marginBottom: '18px' }}>Assinatura presencial e carimbo</p>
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
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '28px', margin: '28px 0 18px' }}>
            <div style={{ borderBottom: '1px solid #1a1a2e', paddingBottom: '5px', fontSize: '10px', color: '#666' }}>Local</div>
            <div style={{ borderBottom: '1px solid #1a1a2e', paddingBottom: '5px', fontSize: '10px', color: '#666' }}>Data</div>
          </div>
          <p style={{ ...estiloParagrafo, fontSize: '10px', color: '#666' }}>
            Este relatório foi gerado pela plataforma OncoNexo como ferramenta computacional de suporte à decisão clínica oncológica. Os resultados apresentados são baseados em modelos matemáticos e não substituem a avaliação clínica presencial, o julgamento médico individualizado, nem as diretrizes de prática clínica vigentes. O médico signatário é o responsável pelas decisões terapêuticas tomadas com base neste documento.
          </p>
          <p style={{ ...estiloParagrafo, fontSize: '10px', color: '#555', fontFamily: 'monospace' }}>
            Autenticidade: {assinatura?.codigoAutenticidade || 'ONC-PENDENTE'}
          </p>
        </div>

        {/* RODAPÉ */}
        <div style={{ padding: '24px 48px', borderTop: '1px solid #d0d7e2', marginTop: '0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div style={{ fontSize: '10px', color: '#aaa' }}>
              Documento gerado automaticamente pelo OncoNexo<br />
              {dados.baseConceitual}
            </div>
            <div style={{ fontSize: '10px', color: '#aaa' }}>
              Paginação final inserida na exportação
            </div>
          </div>
        </div>
      </div>
    );
  }
);

RelatorioPDFTemplate.displayName = 'RelatorioPDFTemplate';


