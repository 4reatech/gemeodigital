import type { StatusPaciente } from './paciente';

export type NivelAlerta = 'critico' | 'atencao' | 'informativo';

export type Alerta = {
  id: string;
  pacienteId: string;
  paciente: string;
  titulo: string;
  descricao: string;
  nivel: NivelAlerta;
  tempo: string;
  variaveis: Array<{
    nome: string;
    valor: string;
    status: StatusPaciente;
  }>;
  recomendacao: string;
  origem?: string;
  dadoGerador?: string;
  exame?: string;
  biomarcador?: string;
  tendencia?: string;
  revisar?: string;
};
