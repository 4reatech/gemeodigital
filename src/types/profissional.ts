export type StatusProfissional = 'ativo' | 'convidado' | 'inativo';
export type TipoProfissional = 'medico' | 'enfermagem' | 'farmacia' | 'psicologia' | 'nutricao' | 'fisioterapia' | 'outro';
export type PapelAssistencial = 'proprietario' | 'oncologista_responsavel' | 'medico_assistente' | 'radiologista' | 'patologista' | 'enfermagem_referencia' | 'farmaceutico' | 'apoio_clinico';
export type NivelAcessoEquipe = 'leitura' | 'clinico' | 'completo';
export type PrioridadeOperacional = 'rotina' | 'prioritaria' | 'urgente';

export type Profissional = {
  id: string;
  owner_doctor_id: string;
  user_id?: string | null;
  name: string;
  email: string;
  crm?: string | null;
  specialty: string;
  institution?: string | null;
  professional_type: TipoProfissional;
  phone?: string | null;
  availability?: string | null;
  status: StatusProfissional;
  active_patient_count?: string | number;
};

export type MembroEquipe = {
  id: string;
  patient_id: string;
  professional_id: string;
  care_role: PapelAssistencial;
  is_primary: boolean;
  receives_alerts: boolean;
  access_level: NivelAcessoEquipe;
  notes?: string | null;
  started_at: string;
  ended_at?: string | null;
  professional_name: string;
  professional_email: string;
  professional_crm?: string | null;
  professional_specialty: string;
  professional_institution?: string | null;
  professional_type: TipoProfissional;
  professional_status: StatusProfissional;
  professional_availability?: string | null;
};

export type CoordenacaoAssistencial = {
  patient_id: string;
  coordinator_member_id?: string | null;
  priority: PrioridadeOperacional;
  next_case_review_at?: string | null;
  handoff_notes?: string | null;
};

export type PendenciaEquipe = {
  id: string;
  patient_id: string;
  assigned_member_id?: string | null;
  title: string;
  description?: string | null;
  due_at?: string | null;
  priority: PrioridadeOperacional;
  status: 'aberta' | 'concluida' | 'cancelada';
  created_at: string;
  completed_at?: string | null;
};

export type PassagemCuidado = {
  id: string;
  patient_id: string;
  created_by: string;
  created_by_name?: string | null;
  note: string;
  created_at: string;
};

export type EventoAuditoriaEquipe = {
  id: string;
  patient_id: string;
  event_type: string;
  details: Record<string, unknown> | string;
  created_at: string;
  actor_name?: string;
};

export type EquipeAssistencial = {
  patient: {
    id: string;
    name: string;
    tumor_type: string;
    treatment_line?: string | null;
    ecog: number;
  };
  members: MembroEquipe[];
  coordination: CoordenacaoAssistencial | null;
  handoffs: PassagemCuidado[];
  tasks: PendenciaEquipe[];
  recent_audit: EventoAuditoriaEquipe[];
};
