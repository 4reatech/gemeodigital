import type { Paciente } from '../types/paciente';
import { getLatestBiomarkers, listPatientDocuments } from './api';
import type { SaudePacienteCalculada } from './patientHealth';
import { calcularSaudePaciente } from './patientHealth';

export type StatusClinicoPaciente = SaudePacienteCalculada['statusBadge'];

export type PacienteComSaude = Paciente & {
  statusClinico: StatusClinicoPaciente;
  rotuloClinico: string;
  scoreClinico: number;
  tumorClinico: Paciente['tumor'];
};

export function scorePorStatusClinico(status: StatusClinicoPaciente, fallback: number) {
  if (status === 'critico') return 9;
  if (status === 'risco-biologico') return 7;
  if (status === 'monitoramento' || status === 'atencao') return 5;
  if (status === 'sem-dados') return fallback;
  return Math.min(fallback || 2, 4);
}

export function tumorPorStatusClinico(status: StatusClinicoPaciente, fallback: Paciente['tumor']): Paciente['tumor'] {
  if (status === 'critico') return 'progressao';
  if (status === 'risco-biologico' || status === 'monitoramento' || status === 'atencao') return 'em-risco';
  if (status === 'sem-dados') return fallback;
  return 'estavel';
}

export function rotuloPorStatusClinico(status: StatusClinicoPaciente) {
  const rotulos: Record<StatusClinicoPaciente, string> = {
    critico: 'Emergencia critica - Nivel 3',
    'risco-biologico': 'Risco biologico - Nivel 2',
    monitoramento: 'Monitoramento - Nivel 1',
    atencao: 'Atencao',
    estavel: 'Estavel',
    'sem-dados': 'Sem dados suficientes',
  };
  return rotulos[status];
}

export function statusContaComoRisco(status: StatusClinicoPaciente) {
  return status === 'atencao' || status === 'monitoramento' || status === 'risco-biologico';
}

export async function enriquecerPacienteComSaude(paciente: Paciente): Promise<PacienteComSaude> {
  try {
    const [documentos, biomarkers] = await Promise.all([
      listPatientDocuments(paciente.id),
      getLatestBiomarkers(paciente.id),
    ]);
    const saude = calcularSaudePaciente(biomarkers, documentos, paciente);
    const statusClinico = saude.statusBadge;

    return {
      ...paciente,
      statusClinico,
      rotuloClinico: saude.rotulo || rotuloPorStatusClinico(statusClinico),
      scoreClinico: scorePorStatusClinico(statusClinico, paciente.scoreRisco),
      tumorClinico: tumorPorStatusClinico(statusClinico, paciente.tumor),
      resumo: saude.resumo || paciente.resumo,
    };
  } catch {
    const statusClinico = paciente.status;
    return {
      ...paciente,
      statusClinico,
      rotuloClinico: rotuloPorStatusClinico(statusClinico),
      scoreClinico: scorePorStatusClinico(statusClinico, paciente.scoreRisco),
      tumorClinico: tumorPorStatusClinico(statusClinico, paciente.tumor),
    };
  }
}
