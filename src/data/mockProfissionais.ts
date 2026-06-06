import type { Profissional } from '../types/profissional';

export const mockProfissionais: Profissional[] = [
  { id: 'p1', owner_doctor_id: 'demo', name: 'Dra. Helena Costa', crm: 'SP-123456', specialty: 'Oncologia Clinica', institution: 'Hospital das Clinicas', email: 'helena@hospital.br', professional_type: 'medico', status: 'ativo' },
  { id: 'p2', owner_doctor_id: 'demo', name: 'Dr. Caio Martins', crm: 'SP-654321', specialty: 'Radiologia', institution: 'Hospital das Clinicas', email: 'caio@hospital.br', professional_type: 'medico', status: 'ativo' },
  { id: 'p3', owner_doctor_id: 'demo', name: 'Dra. Laura Nunes', crm: 'PE-889977', specialty: 'Patologia', institution: 'Rede ImunoCare', email: 'laura@imunocare.br', professional_type: 'medico', status: 'convidado' },
];
