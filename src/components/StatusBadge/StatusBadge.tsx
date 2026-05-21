import './StatusBadge.css';

/* Todos os status possíveis para um emblema de status */
type PropsEmblemaStatus = {
  status: 'critico' | 'atencao' | 'estavel' | 'informativo' | 'agendada' | 'realizada' | 'cancelada' | 'pendente' | 'analisado' | 'revisao' | 'ativo' | 'convidado' | 'inativo' | 'rascunho' | 'finalizado';
  children?: string;
};

/* Mapeamento de status para rótulo exibido no emblema */
const rotulos: Record<PropsEmblemaStatus['status'], string> = {
  critico: 'Crítico',
  atencao: 'Atenção',
  estavel: 'Estável',
  informativo: 'Info',
  agendada: 'Agendada',
  realizada: 'Realizada',
  cancelada: 'Cancelada',
  pendente: 'Pendente',
  analisado: 'Analisado',
  revisao: 'Revisão',
  ativo: 'Ativo',
  convidado: 'Convidado',
  inativo: 'Inativo',
  rascunho: 'Rascunho',
  finalizado: 'Finalizado',
};

/* Emblema colorido que indica o status clínico ou operacional de um item */
export function StatusBadge({ status, children }: PropsEmblemaStatus) {
  return <span className={`emblema-status emblema-status--${status}`}>{children ?? rotulos[status]}</span>;
}
