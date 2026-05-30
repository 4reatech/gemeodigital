export type PerfilCancer = {
  id: string;
  label: string;
  subtipos: string[];
  biomarcadores: string[];
  estagiosSugeridos: string[];
  intencoesSugeridas: string[];
  modalidadesSugeridas: string[];
};

export const CATALOGO_TIPOS_CANCER: PerfilCancer[] = [
  {
    id: 'pulmao',
    label: 'Câncer de pulmão',
    subtipos: ['CPNPC adenocarcinoma', 'CPNPC escamoso', 'CPNPC não pequenas células NOS', 'CPPC (SCLC)', 'CPPC variantes', 'Mesotelioma'],
    biomarcadores: ['PD-L1', 'EGFR', 'ALK', 'ROS1', 'BRAF', 'KRAS', 'MET', 'RET', 'NTRK', 'TMB', 'ctDNA'],
    estagiosSugeridos: ['I', 'II', 'IIIA', 'IIIB', 'IV', 'IV oligometastático'],
    intencoesSugeridas: ['Curativa', 'Controle de doença', 'Paliativa'],
    modalidadesSugeridas: ['Imunoterapia anti-PD-1/PD-L1', 'Imunoterapia combinada anti-PD-1 + anti-CTLA-4', 'Quimioterapia', 'Terapia alvo', 'Terapia combinada'],
  },
  {
    id: 'mama',
    label: 'Câncer de mama',
    subtipos: ['Luminal A', 'Luminal B', 'HER2 positivo', 'Triplo negativo', 'Carcinoma in situ', 'Não definido'],
    biomarcadores: ['HER2', 'ER', 'PR', 'BRCA1', 'BRCA2', 'Ki-67', 'PD-L1', 'PIK3CA', 'ctDNA'],
    estagiosSugeridos: ['0', 'I', 'II', 'IIIA', 'IIIB', 'IV'],
    intencoesSugeridas: ['Neoadjuvante', 'Adjuvante', 'Curativa', 'Controle de doença', 'Paliativa'],
    modalidadesSugeridas: ['Hormonioterapia', 'Quimioterapia', 'Imunoterapia anti-PD-1/PD-L1', 'Anticorpo monoclonal', 'ADC - anticorpo droga conjugado', 'Inibidor PARP', 'Terapia combinada'],
  },
  {
    id: 'melanoma',
    label: 'Melanoma',
    subtipos: ['Melanoma cutâneo', 'Melanoma mucoso', 'Melanoma uveal', 'Melanoma acral', 'Não definido'],
    biomarcadores: ['BRAF', 'NRAS', 'KIT', 'PD-L1', 'TMB', 'LDH', 'ctDNA'],
    estagiosSugeridos: ['I', 'II', 'III', 'IV'],
    intencoesSugeridas: ['Adjuvante', 'Controle de doença', 'Paliativa'],
    modalidadesSugeridas: ['Imunoterapia anti-PD-1/PD-L1', 'Imunoterapia combinada anti-PD-1 + anti-CTLA-4', 'Terapia alvo', 'Terapia combinada'],
  },
  {
    id: 'renal',
    label: 'Carcinoma renal',
    subtipos: ['Carcinoma de células claras', 'Carcinoma papilífero', 'Carcinoma cromófobo', 'Carcinoma de Bellini', 'Não definido'],
    biomarcadores: ['PD-L1', 'VHL', 'PBRM1', 'BAP1', 'TMB', 'LDH', 'ctDNA'],
    estagiosSugeridos: ['I', 'II', 'III', 'IV'],
    intencoesSugeridas: ['Curativa', 'Controle de doença', 'Paliativa'],
    modalidadesSugeridas: ['Imunoterapia anti-PD-1/PD-L1', 'Imunoterapia combinada anti-PD-1 + anti-CTLA-4', 'Terapia alvo', 'Terapia combinada'],
  },
  {
    id: 'colorretal',
    label: 'Câncer colorretal',
    subtipos: ['Adenocarcinoma colorretal', 'MSI-H/dMMR', 'MSS/pMMR', 'Carcinoma mucinoso', 'Não definido'],
    biomarcadores: ['MSI/MMR', 'KRAS', 'NRAS', 'BRAF', 'HER2', 'PD-L1', 'ctDNA', 'TMB'],
    estagiosSugeridos: ['I', 'II', 'III', 'IV'],
    intencoesSugeridas: ['Neoadjuvante', 'Adjuvante', 'Curativa', 'Controle de doença', 'Paliativa'],
    modalidadesSugeridas: ['Quimioterapia', 'Imunoterapia anti-PD-1/PD-L1', 'Terapia alvo', 'Terapia combinada'],
  },
  {
    id: 'gastrico',
    label: 'Câncer gástrico',
    subtipos: ['Adenocarcinoma gástrico', 'HER2 positivo', 'MSI-H/dMMR', 'Carcinoma difuso', 'Não definido'],
    biomarcadores: ['HER2', 'PD-L1', 'MSI/MMR', 'CLDN18.2', 'ctDNA'],
    estagiosSugeridos: ['I', 'II', 'III', 'IV'],
    intencoesSugeridas: ['Neoadjuvante', 'Adjuvante', 'Controle de doença', 'Paliativa'],
    modalidadesSugeridas: ['Quimioterapia', 'Imunoterapia anti-PD-1/PD-L1', 'Anticorpo monoclonal', 'Terapia combinada'],
  },
  {
    id: 'pancreas',
    label: 'Câncer de pâncreas',
    subtipos: ['Adenocarcinoma pancreático', 'Carcinoma neuroendócrino', 'Não definido'],
    biomarcadores: ['BRCA1', 'BRCA2', 'MSI/MMR', 'KRAS', 'ctDNA', 'CA 19-9'],
    estagiosSugeridos: ['I', 'II', 'III', 'IV'],
    intencoesSugeridas: ['Curativa', 'Controle de doença', 'Paliativa'],
    modalidadesSugeridas: ['Quimioterapia', 'Inibidor PARP', 'Terapia combinada'],
  },
  {
    id: 'prostata',
    label: 'Câncer de próstata',
    subtipos: ['Adenocarcinoma de próstata', 'Variante neuroendócrina', 'Não definido'],
    biomarcadores: ['PSA', 'BRCA1', 'BRCA2', 'MSI/MMR', 'ctDNA'],
    estagiosSugeridos: ['I', 'II', 'III', 'IV'],
    intencoesSugeridas: ['Curativa', 'Controle de doença', 'Paliativa'],
    modalidadesSugeridas: ['Hormonioterapia', 'Quimioterapia', 'Imunoterapia anti-PD-1/PD-L1', 'Radioterapia'],
  },
  {
    id: 'default',
    label: 'Outro tumor sólido',
    subtipos: ['Não definido', 'Carcinoma de células escamosas', 'Adenocarcinoma', 'MSI-H/dMMR'],
    biomarcadores: ['PD-L1', 'TMB', 'MSI/MMR', 'ctDNA', 'LDH'],
    estagiosSugeridos: ['I', 'II', 'III', 'III-A', 'III-B', 'IV', 'IV oligometastático'],
    intencoesSugeridas: ['Neoadjuvante', 'Adjuvante', 'Curativa', 'Controle de doença', 'Paliativa'],
    modalidadesSugeridas: ['Imunoterapia anti-PD-1/PD-L1', 'Quimioterapia', 'Terapia alvo', 'Terapia combinada', 'Observação ativa'],
  },
];

export function perfilPorTipoCancer(tipoLabel: string): PerfilCancer {
  const normalizado = tipoLabel.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return (
    CATALOGO_TIPOS_CANCER.find((p) =>
      normalizado.includes(p.id) ||
      p.label.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() === normalizado,
    ) || CATALOGO_TIPOS_CANCER.find((p) => p.id === 'default')!
  );
}
