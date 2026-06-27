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
  onApply: (treatment: SimulationTreatment) => void;
  perfilLabel: string;
};

/* Categorias das abas de filtro */
const categoriasAbas = ['Todos', 'Imunoterapia', 'Alvo', 'Quimio', 'Suporte', 'Procedimentos'] as const;
type CategoriaAba = (typeof categoriasAbas)[number];

/* Caixa de simulação — biblioteca lateral com busca e abas de categoria */
export function SimulationToolbox({ treatments, appliedIds, onApply, perfilLabel }: PropsCaixaSimulacao) {
  const [busca, setBusca] = useState('');
  const [abaAtiva, setAbaAtiva] = useState<CategoriaAba>('Todos');
  const [modalTodosAberto, setModalTodosAberto] = useState(false);

  /* Filtra tratamentos conforme busca e aba ativa */
  const tratamentosFiltrados = useMemo(() => {
    let filtrados = [...treatments];

    /* Filtro por busca (nome e descrição) */
    const termo = busca.trim().toLowerCase();
    if (termo) {
      filtrados = filtrados.filter((item) =>
        item.nome.toLowerCase().includes(termo) || item.descricao.toLowerCase().includes(termo),
      );
    }

    /* Filtro por aba */
    switch (abaAtiva) {
      case 'Todos':
        /* Mantém todos */
        break;
      case 'Imunoterapia':
        filtrados = filtrados.filter(
          (item) =>
            (item.categoria === 'Medicamento' &&
              (item.nome.toLowerCase().includes('mabe') ||
                item.nome.toLowerCase().includes('lumabe') ||
                item.nome.toLowerCase().includes('zumabe'))) ||
            item.descricao.toLowerCase().includes('anti-pd') ||
            item.descricao.toLowerCase().includes('anti-ctla'),
        );
        break;
      case 'Alvo':
        filtrados = filtrados.filter(
          (item) =>
            item.descricao.toLowerCase().includes('egfr') ||
            item.descricao.toLowerCase().includes('braf') ||
            item.descricao.toLowerCase().includes('vegfr') ||
            item.descricao.toLowerCase().includes('tki') ||
            item.descricao.toLowerCase().includes('anti-egfr'),
        );
        break;
      case 'Quimio':
        filtrados = filtrados.filter(
          (item) => {
            const anyItem = item as any;
            return (
              item.nome.toLowerCase().includes('carboplatina') ||
              item.nome.toLowerCase().includes('pemetrexede') ||
              item.nome.toLowerCase().includes('paclitaxel') ||
              (item.categoria === 'Tratamento' &&
                !(
                  (item.nome.toLowerCase().includes('mabe') ||
                    item.nome.toLowerCase().includes('lumabe') ||
                    item.nome.toLowerCase().includes('zumabe')) ||
                  item.descricao.toLowerCase().includes('anti-pd') ||
                  item.descricao.toLowerCase().includes('anti-ctla') ||
                  item.descricao.toLowerCase().includes('egfr') ||
                  item.descricao.toLowerCase().includes('braf') ||
                  item.descricao.toLowerCase().includes('vegfr') ||
                  item.descricao.toLowerCase().includes('tki') ||
                  item.descricao.toLowerCase().includes('anti-egfr') ||
                  (anyItem.impactoRisco < 0 ||
                    item.nome.toLowerCase().includes('cortico') ||
                    item.nome.toLowerCase().includes('hidrat') ||
                    item.nome.toLowerCase().includes('oxigeno') ||
                    item.nome.toLowerCase().includes('fisio') ||
                    item.nome.toLowerCase().includes('ajuste') ||
                    anyItem.categoria === 'Procedimento' ||
                    item.nome.toLowerCase().includes('biopsia') ||
                    item.nome.toLowerCase().includes('painel') ||
                    item.nome.toLowerCase().includes('confirmacao') ||
                    item.nome.toLowerCase().includes('experimental'))
                ))
            );
          },
        );
        break;
      case 'Suporte':
        filtrados = filtrados.filter(
          (item) =>
            item.impactoRisco < 0 ||
            item.nome.toLowerCase().includes('cortico') ||
            item.nome.toLowerCase().includes('hidrat') ||
            item.nome.toLowerCase().includes('oxigeno') ||
            item.nome.toLowerCase().includes('fisio') ||
            item.nome.toLowerCase().includes('ajuste'),
        );
        break;
      case 'Procedimentos':
        filtrados = filtrados.filter(
          (item) =>
            item.categoria === 'Procedimento' ||
            item.nome.toLowerCase().includes('biopsia') ||
            item.nome.toLowerCase().includes('painel') ||
            item.nome.toLowerCase().includes('confirmacao') ||
            item.nome.toLowerCase().includes('experimental'),
        );
        break;
    }

    return filtrados;
  }, [busca, abaAtiva, treatments]);

  const tratamentosVisiveis = tratamentosFiltrados.slice(0, LIMITE_TRATAMENTOS_VISIVEIS);
  const haMaisTratamentos = tratamentosFiltrados.length > LIMITE_TRATAMENTOS_VISIVEIS;

  function renderCartoes(itens: SimulationTreatment[]) {
    return itens.map((item) => (
      <TreatmentCard
        key={item.id}
        treatment={item}
        applied={appliedIds.includes(item.id)}
        onApply={onApply}
        compacto
      />
    ));
  }

  return (
    <aside className="caixa-simulacao">
      {/* Cabeçalho fixo com título, perfil e campo de busca */}
      <div className="caixa-simulacao__cabecalho">
        <span>Tratamentos disponíveis</span>
        <strong>Personalizado para {perfilLabel}</strong>
        <input
          type="search"
          value={busca}
          onChange={(event) => setBusca(event.target.value)}
          placeholder="Buscar medicamento..."
          aria-label="Buscar tratamentos"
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
          >
            {categoria}
          </button>
        ))}
      </div>

      {/* Área rolável com os tratamentos */}
      <div className="caixa-simulacao__lista">
        {tratamentosFiltrados.length ? (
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
        ) : (
          <EmptyState title="Nenhum tratamento encontrado" description="Tente ajustar os filtros ou a busca." />
        )}
      </div>

      <Modal
        title="Biblioteca terapêutica"
        description={`${tratamentosFiltrados.length} opções para ${perfilLabel}`}
        open={modalTodosAberto}
        onClose={() => setModalTodosAberto(false)}
      >
        <div className="caixa-simulacao__modal-lista">{renderCartoes(tratamentosFiltrados)}</div>
      </Modal>
    </aside>
  );
}
