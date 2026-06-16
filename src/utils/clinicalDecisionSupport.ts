/* ─────────────────────────────────────────────
   clinicalDecisionSupport.ts
   Motor de apoio à decisão clínica do protótipo.

   Exporta getClinicalReview(paciente) → ClinicalReview
   que é consumido por:
   - ClinicalReviewPanel (exibe checklist, flags e evidências)
   - Dashboard (conta flagsCriticas e pacientesComPendencia nos KPIs)
   ───────────────────────────────────────────── */

import type { Paciente, StatusPaciente } from '../types/paciente';
import type { CancerProfile } from '../types/simulacao';

/* Estrutura completa de revisão clínica retornada por getClinicalReview.
   Cada campo alimenta uma seção diferente do ClinicalReviewPanel. */
export type ClinicalReview = {
  profile: CancerProfile;          /* perfil oncológico detectado */
  profileLabel: string;            /* rótulo legível do perfil */
  requiredData: string[];          /* dados necessários para simulação segura */
  missingData: string[];           /* dados ausentes nos dados atuais */
  safetyFlags: Array<{
    label: string;                 /* título do alerta */
    status: StatusPaciente;        /* criticidade: 'critico' | 'atencao' | 'estavel' */
    detail: string;                /* descrição completa do alerta */
  }>;
  checklist: string[];             /* lista de validações obrigatórias antes de simular */
  evidence: Array<{
    label: string;                 /* nome da referência científica */
    url: string;                   /* link externo (NCI PDQ, iRECIST, etc.) */
  }>;
};

/* Detecta o perfil oncológico do paciente lendo o texto
   de diagnóstico e protocolo. Mesma lógica usada em EnsaioInSilico.tsx
   (as duas são independentes para não criar dependência circular). */
export function getClinicalProfile(paciente: Paciente): CancerProfile {
  const text = `${paciente.diagnostico} ${paciente.protocolo}`.toLowerCase();
  if (text.includes('pancre')) return 'pancreas';
  if (text.includes('colorretal') || text.includes('colon') || text.includes('reto')) return 'colorretal';
  if (text.includes('mama')) return 'mama';
  if (text.includes('gastr')) return 'gastrico';
  if (text.includes('prostata')) return 'prostata';
  if (text.includes('melanoma')) return 'melanoma';
  if (text.includes('renal')) return 'renal';
  if (text.includes('cpnpc')) return 'cpnpc';
  if (text.includes('pulmonar') || text.includes('pulmao') || text.includes('nsclc')) return 'pulmao';
  return 'outro';
}

/* Converte o CancerProfile interno em texto legível para exibição. */
export function getClinicalProfileLabel(profile: CancerProfile) {
  const labels: Record<CancerProfile, string> = {
    cpnpc: 'CPNPC / NSCLC',
    pulmao: 'Cancer de pulmao',
    mama: 'Cancer de mama',
    melanoma: 'Melanoma',
    renal: 'Carcinoma renal',
    colorretal: 'Cancer colorretal',
    gastrico: 'Cancer gastrico',
    pancreas: 'Cancer de pancreas',
    prostata: 'Cancer de prostata',
    outro: 'Outro tumor solido',
    todos: 'Perfil oncologico',
  };
  return labels[profile];
}

/* Verifica se o paciente possui uma métrica específica registrada no painel.
   Usada em getMissingData para detectar dados ausentes. */
function hasMetric(paciente: Paciente, name: string) {
  return paciente.metricas.some(
    (metric) => metric.nome.toLowerCase() === name.toLowerCase(),
  );
}

/* Retorna a lista de dados clínicos recomendados para simulação segura
   conforme o tipo de câncer.
   - common: campos exigidos para qualquer perfil
   - byProfile: campos extras por tipo (ex: EGFR para CPNPC, BRAF para melanoma) */
function getRequiredData(profile: CancerProfile) {
  const common = [
    'NLR seriado',
    'LDH ou marcador de carga tumoral',
    'ALT/AST',
    'ECOG atualizado',
    'Sintomas diarios',
  ];

  const byProfile: Record<CancerProfile, string[]> = {
    cpnpc:    ['PD-L1', 'EGFR/ALK/ROS1/BRAF/MET/RET/NTRK quando aplicavel', 'ctDNA se houver resistencia suspeita', ...common],
    pulmao:   ['PD-L1', 'EGFR/ALK/ROS1/BRAF/MET/RET/NTRK quando aplicavel', ...common],
    mama:     ['ER/PR/HER2', 'BRCA/PIK3CA/ESR1 quando aplicavel', ...common],
    melanoma: ['BRAF V600', 'LDH', 'TMB quando disponivel', ...common],
    renal:    ['Creatinina/eGFR', 'Pressao arterial', 'PCR/LDH', 'Lipase se houver sintomas', ...common],
    colorretal: ['RAS/RAF', 'MSI/dMMR', 'HER2 quando aplicavel', ...common],
    gastrico: ['HER2', 'PD-L1 CPS', 'CLDN18.2', 'MSI/dMMR', ...common],
    pancreas: ['Bilirrubina', 'BRCA1/2', 'MSI/dMMR se suspeito', ...common],
    prostata: ['PSA', 'Gleason', 'BRCA1/2', 'PSMA quando aplicavel', ...common],
    outro:    ['Painel molecular amplo quando aplicavel', ...common],
    todos:    common,
  };

  return byProfile[profile];
}

/* Compara os dados disponíveis com os dados obrigatórios
   e retorna uma lista de pendências.
   Exibida no ClinicalReviewPanel como "dados faltando". */
function getMissingData(paciente: Paciente, profile: CancerProfile) {
  const missing: string[] = [];

  /* LDH ausente nas métricas do paciente */
  if (!hasMetric(paciente, 'LDH'))
    missing.push('LDH nao informado no painel atual');

  /* Sem nenhum documento do tipo imagem */
  if (!paciente.documentos.some((doc) => doc.tipo === 'imagem'))
    missing.push('Imagem recente deve ser confirmada antes de decisao');

  /* Para CPNPC: sem CT ou perfil molecular */
  if (profile === 'cpnpc' && !paciente.documentos.some((doc) => doc.nome.toLowerCase().includes('ct')))
    missing.push('Perfil molecular/ctDNA nao anexado');

  if (profile === 'melanoma')
    missing.push('BRAF V600 nao registrado nos dados atuais');

  /* Para carcinoma renal: creatinina ausente */
  if (profile === 'renal' && !hasMetric(paciente, 'Creatinina'))
    missing.push('Funcao renal nao registrada no painel atual');

  return missing;
}

/* Gera alertas de segurança com base no status e nas métricas do paciente.
   Cada flag tem um label, status ('critico'/'atencao'/'estavel') e detalhe.
   Exibidos no ClinicalReviewPanel e contados no KPI do Dashboard. */
function getSafetyFlags(paciente: Paciente) {
  const flags: ClinicalReview['safetyFlags'] = [];

  /* Métricas com status crítico ou de atenção */
  const criticalMetrics = paciente.metricas.filter((m) => m.status === 'critico');
  const attentionMetrics = paciente.metricas.filter((m) => m.status === 'atencao');

  /* Risco global: acionado se o paciente é crítico OU se o scoreRisco ≥ 7 */
  if (paciente.status === 'critico' || paciente.scoreRisco >= 7) {
    flags.push({
      label: 'Risco global elevado',
      status: 'critico',
      detail: 'Score alto exige revisao humana antes de simular intensificacao terapeutica.',
    });
  }

  /* Biomarcadores fora da zona segura */
  if (criticalMetrics.length) {
    flags.push({
      label: 'Biomarcadores criticos',
      status: 'critico',
      detail: `${criticalMetrics.map((m) => m.nome).join(', ')} fora da zona segura simulada.`,
    });
  }

  /* Biomarcadores que precisam de acompanhamento serial */
  if (attentionMetrics.length) {
    flags.push({
      label: 'Monitoramento ampliado',
      status: 'atencao',
      detail: `${attentionMetrics.map((m) => m.nome).join(', ')} requer tendencia seriada, nao leitura isolada.`,
    });
  }

  /* Se nenhum alerta foi gerado, adiciona um flag positivo */
  if (!flags.length) {
    flags.push({
      label: 'Sem alerta critico nos dados atuais',
      status: 'estavel',
      detail: 'Manter revisao de sintomas, exames e protocolo institucional.',
    });
  }

  return flags;
}

/* Retorna links de evidência científica conforme o perfil oncológico.
   Exibidos como referências clicáveis no ClinicalReviewPanel.
   Fonte: NCI PDQ e artigo original do iRECIST (PMC). */
function getEvidence(profile: CancerProfile) {
  const links: Record<CancerProfile, ClinicalReview['evidence']> = {
    cpnpc: [
      { label: 'NCI PDQ - CPNPC/NSCLC', url: 'https://www.cancer.gov/types/lung/patient/non-small-cell-lung-treatment-pdq' },
      { label: 'iRECIST - progressao nao confirmada', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5648544/' },
    ],
    pulmao: [
      { label: 'NCI PDQ - Pulmao', url: 'https://www.cancer.gov/types/lung' },
      { label: 'iRECIST - progressao nao confirmada', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5648544/' },
    ],
    mama: [
      { label: 'NCI PDQ - Mama', url: 'https://www.cancer.gov/types/breast' },
      { label: 'iRECIST - progressao nao confirmada', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5648544/' },
    ],
    melanoma: [
      { label: 'NCI PDQ - Melanoma', url: 'https://www.cancer.gov/types/skin/patient/melanoma-treatment-pdq' },
      { label: 'iRECIST - progressao nao confirmada', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5648544/' },
    ],
    renal: [
      { label: 'NCI PDQ - Carcinoma renal', url: 'https://www.cancer.gov/types/kidney/hp/kidney-treatment-pdq' },
      { label: 'iRECIST - progressao nao confirmada', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5648544/' },
    ],
    colorretal: [
      { label: 'NCI PDQ - Colorretal', url: 'https://www.cancer.gov/types/colorectal' },
      { label: 'iRECIST - progressao nao confirmada', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5648544/' },
    ],
    gastrico: [
      { label: 'NCI PDQ - Gastrico', url: 'https://www.cancer.gov/types/stomach' },
      { label: 'iRECIST - progressao nao confirmada', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5648544/' },
    ],
    pancreas: [
      { label: 'NCI PDQ - Pancreas', url: 'https://www.cancer.gov/types/pancreatic' },
      { label: 'iRECIST - progressao nao confirmada', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5648544/' },
    ],
    prostata: [
      { label: 'NCI PDQ - Prostata', url: 'https://www.cancer.gov/types/prostate' },
      { label: 'iRECIST - progressao nao confirmada', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5648544/' },
    ],
    outro: [
      { label: 'NCI - Tratamentos de cancer', url: 'https://www.cancer.gov/about-cancer/treatment/types' },
      { label: 'iRECIST - progressao nao confirmada', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5648544/' },
    ],
    todos: [
      { label: 'NCI - Tratamentos de cancer', url: 'https://www.cancer.gov/about-cancer/treatment/types' },
      { label: 'iRECIST - progressao nao confirmada', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5648544/' },
    ],
  };
  return links[profile];
}

/* ─────────────────────────────────────────────
   FUNÇÃO PRINCIPAL EXPORTADA
   getClinicalReview(paciente) → ClinicalReview

   Agrega todas as funções acima em um único objeto
   que é consumido pelo ClinicalReviewPanel e pelo Dashboard.
   ───────────────────────────────────────────── */
export function getClinicalReview(paciente: Paciente): ClinicalReview {
  const profile = getClinicalProfile(paciente);
  return {
    profile,
    profileLabel: getClinicalProfileLabel(profile),
    requiredData: getRequiredData(profile),
    missingData:  getMissingData(paciente, profile),
    safetyFlags:  getSafetyFlags(paciente),
    /* Checklist fixo de validações obrigatórias antes de usar a simulação */
    checklist: [
      'Confirmar diagnostico, estagio e linha de tratamento no prontuario.',
      'Revisar tendencia de biomarcadores em serie antes de interpretar progressao.',
      'Checar toxicidades imuno-mediadas: pele, pulmonar, hepatica, pancreatica e gastrointestinal.',
      'Registrar justificativa clinica e conduta validada por profissional responsavel.',
    ],
    evidence: getEvidence(profile),
  };
}
