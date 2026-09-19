import { useMemo, useState } from 'react';
import type { SimulationTreatment } from '../../types/simulacao';
import { Modal } from '../Modal/Modal';
import { TreatmentCard } from '../TreatmentCard/TreatmentCard';
import { EmptyState } from '../EmptyState/EmptyState';
import './SimulationToolbox.css';

const LIMITE_TRATAMENTOS_VISIVEIS = 3;

/* Propriedades da caixa de simulação (biblioteca de tratamentos) */
type PropsCaixaSimulacao = {
  treatments: SimulationTreatment[];
  appliedIds: string[];
  blockedReasons?: Record<string, string>;
  onApply: (treatment: SimulationTreatment) => void;
  perfilLabel: string;
  loading?: boolean;
  disabled?: boolean;
  onCreateCustom?: () => void;
};

/* Categorias das abas de filtro */
const categoriasAbas = ['Todos', 'Imunoterapia', 'Alvo', 'Quimio', 'Suporte', 'Procedimentos'] as const;
type CategoriaAba = (typeof categoriasAbas)[number];

const termosImunoterapia = [
  'pembrolizumabe', 'nivolumabe', 'atezolizumabe', 'durvalumabe',
  'ipilimumabe', 'relatlimabe', 'anti-pd', 'anti-ctla', 'checkpoint', 'imunoterapia',
];

const termosAlvo = [
  'egfr', 'alk', 'ros1', 'ret', 'ntrk', 'braf', 'mek', 'vegfr', 'tki',
  'anti-egfr', 'anti-her2', 'her2', 'parp', 'psma', 'adc', 'trop-2',
  'cdk', 'lag-3', 'mtor', 'radioligante', 'androgenico', 'hormonal',
  'anti-vegf', 'anti-vegfr',
];

const termosQuimio = [
  'carboplatina', 'cisplatina', 'oxaliplatina', 'pemetrexede', 'paclitaxel',
  'docetaxel', 'cabazitaxel', 'doxorrubicina', 'ciclofosfamida',
  'capecitabina', 'gencitabina', 'gemcitabina', 'irinotecano', 'etoposido',
  '5-fu', 'fluoropirimidina', 'folfox', 'folfiri', 'folfirinox',
  'folfoxiri', 'flot', 'trifluridina', 'tipiracil', 'quimioterapia', 'taxano',
];

const termosSuporte = ['cortico', 'hidrat', 'oxigeno', 'fisio', 'ajuste', 'suporte', 'nutricao'];
const termosProcedimento = ['biopsia', 'painel', 'confirmacao', 'ngs', 'experimental'];

function textoTratamento(item: SimulationTreatment) {
  return [item.nome, item.descricao, item.indicacao, item.categoria, ...(item.biomarcadores || [])]
    .join(' ')
    .toLowerCase();
}

function contemTermo(texto: string, termos: string[]) {
  return termos.some((termo) => texto.includes(termo));
}

/* Caixa de simulação — biblioteca lateral com busca e abas de categoria */
export function SimulationToolbox({ treatments, appliedIds, blockedReasons = {}, onApply, perfilLabel, loading = false, disabled = false, onCreateCustom }: PropsCaixaSimulacao) {
  const [busca, setBusca] = useState('');
  const [abaAtiva, setAbaAtiva] = useState<CategoriaAba>('Todos');
  const [modalTodosAberto, setModalTodosAberto] = useState(false);

  /* Filtra tratamentos conforme busca e aba ativa */
  const tratamentosFiltrados = useMemo(() => {
    let filtrados = [...treatments];

    /* Filtro por busca (nome e descrição) */
    const termo = busca.trim().toLowerCase();
    if (termo) {
      filtrados = filtrados.filter((item) => textoTratamento(item).includes(termo));
    }

    /* Filtro por aba */
    switch (abaAtiva) {
      case 'Todos':
        /* Mantém todos */
        break;
      case 'Imunoterapia':
        filtrados = filtrados.filter((item) => contemTermo(textoTratamento(item), termosImunoterapia));
        break;
      case 'Alvo':
        filtrados = filtrados.filter((item) => contemTermo(textoTratamento(item), termosAlvo));
        break;
      case 'Quimio':
        filtrados = filtrados.filter(
          (item) => {
            const texto = textoTratamento(item);
            const suporteOuProcedimento = item.impactoRisco < 0
              || item.categoria === 'Procedimento'
              || contemTermo(texto, termosSuporte)
              || contemTermo(texto, termosProcedimento);
            if (contemTermo(texto, termosQuimio) && !suporteOuProcedimento) return true;
            return (
              (item.categoria === 'Tratamento' &&
                !(
                  contemTermo(texto, termosImunoterapia) ||
                  contemTermo(texto, termosAlvo) ||
                  suporteOuProcedimento
                ))
            );
          },
        );
        break;
      case 'Suporte':
        filtrados = filtrados.filter(
          (item) => item.impactoRisco < 0 || contemTermo(textoTratamento(item), termosSuporte),
        );
        break;
      case 'Procedimentos':
        filtrados = filtrados.filter(
          (item) => item.categoria === 'Procedimento' || contemTermo(textoTratamento(item), termosProcedimento),
        );
        break;
    }

    return filtrados;
  }, [busca, abaAtiva, treatments]);

  const tratamentosVisiveis = tratamentosFiltrados.slice(0, LIMITE_TRATAMENTOS_VISIVEIS);
  const haMaisTratamentos = tratamentosFiltrados.length > LIMITE_TRATAMENTOS_VISIVEIS;
  const tratamentosAlternativos = tratamentosFiltrados.length || busca.trim()
    ? []
    : treatments.slice(0, LIMITE_TRATAMENTOS_VISIVEIS);
  const elegiveis = treatments.filter((item) => item.eligible !== false && item.simulatable !== false).length;
  const personalizados = treatments.filter((item) => item.sourceKind === 'custom').length;

  function renderCartoes(itens: SimulationTreatment[], compacto = true) {
    return itens.map((item) => (
      <TreatmentCard
        key={item.id}
        treatment={item}
        applied={appliedIds.includes(item.id)}
        conflictReason={blockedReasons[item.id]}
        onApply={onApply}
        compacto={compacto}
        disabled={disabled}
      />
    ));
  }

  return (
    <aside className="caixa-simulacao">
      {/* Cabeçalho fixo com título, perfil e campo de busca */}
      <div className="caixa-simulacao__cabecalho">
        <div className="caixa-simulacao__titulo">
          <span>Biblioteca terapêutica</span>
          {!disabled && onCreateCustom ? (
            <button type="button" onClick={onCreateCustom} aria-label="Adicionar protocolo personalizado" title="Adicionar protocolo personalizado">
              <span aria-hidden="true">+</span> Protocolo
            </button>
          ) : null}
        </div>
        <strong>{loading ? 'Carregando tratamentos para o perfil do paciente...' : perfilLabel}</strong>
        <small>
          {loading
            ? 'Aguarde enquanto a biblioteca terapêutica é preparada.'
            : `${elegiveis} habilitado(s) · ${treatments.length - elegiveis} para revisão · ${personalizados} personalizado(s)`}
        </small>
        <input
          type="search"
          value={busca}
          onChange={(event) => setBusca(event.target.value)}
          placeholder="Buscar medicamento..."
          aria-label="Buscar tratamentos"
          disabled={loading}
        />
      </div>

      {/* Abas de categoria */}
      <div className="caixa-simulacao__abas">
        {categoriasAbas.map((categoria) => (
          <button
            key={categoria}
            type="button"
            className={`caixa-simulacao__aba ${abaAtiva === categoria ? 'caixa-simulacao__aba--ativa' : ''}`}
            onClick={() => setAbaAtiva(categoria)}
            disabled={loading}
          >
            {categoria}
          </button>
        ))}
      </div>

      {/* Área rolável com os tratamentos */}
      <div className="caixa-simulacao__lista">
        {loading ? (
          <div className="caixa-simulacao__carregando" role="status" aria-live="polite">
            <span className="caixa-simulacao__spinner" aria-hidden="true" />
            <strong>Carregando tratamentos</strong>
            <p>Identificando os cenários compatíveis com o diagnóstico e os biomarcadores cadastrados.</p>
          </div>
        ) : tratamentosFiltrados.length ? (
          <div className="caixa-simulacao__itens">
            {renderCartoes(tratamentosVisiveis)}
            {haMaisTratamentos ? (
              <button
                type="button"
                className="caixa-simulacao__ver-mais"
                onClick={() => setModalTodosAberto(true)}
              >
                Ver todos ({tratamentosFiltrados.length})
              </button>
            ) : null}
          </div>
        ) : tratamentosAlternativos.length ? (
          <div className="caixa-simulacao__itens">
            <div className="caixa-simulacao__aviso-filtro">
              <strong>Nenhum item em {abaAtiva}</strong>
              <span>Há tratamentos disponíveis em outras categorias.</span>
              <button type="button" onClick={() => setAbaAtiva('Todos')}>Ver todos</button>
            </div>
            {renderCartoes(tratamentosAlternativos)}
          </div>
        ) : (
          <EmptyState title="Nenhum tratamento encontrado" description="Tente ajustar os filtros ou a busca. Se continuar vazio, revise o tipo tumoral cadastrado." />
        )}
      </div>

      <Modal
        title="Biblioteca terapêutica"
        description={`${tratamentosFiltrados.length} opções para ${perfilLabel}. Itens bloqueados permanecem visíveis com o motivo clínico.`}
        open={modalTodosAberto}
        onClose={() => setModalTodosAberto(false)}
      >
        <div className="caixa-simulacao__modal-aviso">
          As opções exibidas pertencem ao tipo de câncer cadastrado. Quando um cenário não está disponível para este paciente, o cartão informa o biomarcador, critério clínico ou incompatibilidade responsável pelo bloqueio. O catálogo é uma referência para pesquisa e não substitui bula, diretriz, protocolo institucional nem decisão médica.
        </div>
        <div className="caixa-simulacao__modal-lista">{renderCartoes(tratamentosFiltrados, false)}</div>
      </Modal>
    </aside>
  );
}
