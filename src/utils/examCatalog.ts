/** Catálogo oficial de exames/biomarcadores digitalizáveis na plataforma. */
export type CategoriaExameCatalogo = 'Laboratorial' | 'Molecular' | 'Imagem';

export type ExameCatalogo = {
  codigo: string;
  nome: string;
  categoria: CategoriaExameCatalogo;
  aliases: string[];
  biomarcadores?: string[];
};

export const CATALOGO_EXAMES: ExameCatalogo[] = [
  {
    codigo: 'hemograma_completo',
    nome: 'Hemograma completo',
    categoria: 'Laboratorial',
    aliases: ['hemograma', 'hemograma completo', 'cbc', 'complete blood count'],
    biomarcadores: ['Hemoglobina', 'Leucócitos', 'Neutrófilos', 'Linfócitos', 'Plaquetas'],
  },
  {
    codigo: 'ldh',
    nome: 'LDH (Lactato Desidrogenase)',
    categoria: 'Laboratorial',
    aliases: ['ldh', 'lactato desidrogenase', 'desidrogenase lactica'],
    biomarcadores: ['LDH'],
  },
  {
    codigo: 'ctdna',
    nome: 'ctDNA (Biópsia Líquida)',
    categoria: 'Molecular',
    aliases: ['ctdna', 'ct dna', 'biopsia liquida', 'biópsia líquida', 'circulating tumor'],
    biomarcadores: ['ctDNA'],
  },
  {
    codigo: 'tomografia',
    nome: 'Tomografia (TC)',
    categoria: 'Imagem',
    aliases: ['tomografia', 'tomografia computadorizada', 'tc', 'ct scan', 'computed tomography'],
  },
  {
    codigo: 'pet_ct',
    nome: 'PET-CT',
    categoria: 'Imagem',
    aliases: ['pet-ct', 'pet ct', 'petct', 'pet scan', 'fdg', 'suv'],
  },
  {
    codigo: 'pd_l1',
    nome: 'PD-L1',
    categoria: 'Molecular',
    aliases: ['pd-l1', 'pd l1', 'pdl1', 'programmed death'],
    biomarcadores: ['PD-L1'],
  },
  {
    codigo: 'linfocitos',
    nome: 'Linfócitos (contagem isolada)',
    categoria: 'Laboratorial',
    aliases: ['linfocitos', 'linfócitos', 'lymphocytes', 'contagem de linfocitos'],
    biomarcadores: ['Linfócitos'],
  },
  {
    codigo: 'tmb',
    nome: 'TMB (Carga Mutacional Tumoral)',
    categoria: 'Molecular',
    aliases: ['tmb', 'carga mutacional', 'tumor mutational burden'],
    biomarcadores: ['TMB'],
  },
  {
    codigo: 'tgo',
    nome: 'TGO (Transaminase Oxalacética)',
    categoria: 'Laboratorial',
    aliases: ['tgo', 'ast', 'aspartato aminotransferase', 'transaminase oxalacetica'],
    biomarcadores: ['TGO (AST)'],
  },
  {
    codigo: 'tgp',
    nome: 'TGP (Transaminase Pirúvica)',
    categoria: 'Laboratorial',
    aliases: ['tgp', 'alt', 'alanina aminotransferase', 'transaminase piruvica'],
    biomarcadores: ['TGP (ALT)'],
  },
  {
    codigo: 'bilirrubinas',
    nome: 'Bilirrubinas',
    categoria: 'Laboratorial',
    aliases: ['bilirrubina', 'bilirrubinas', 'bilirrubina total', 'bilirrubina direta', 'bilirrubina indireta'],
    biomarcadores: ['Bilirrubinas'],
  },
  {
    codigo: 'amilase',
    nome: 'Amilase',
    categoria: 'Laboratorial',
    aliases: ['amilase'],
    biomarcadores: ['Amilase'],
  },
  {
    codigo: 'lipase',
    nome: 'Lipase',
    categoria: 'Laboratorial',
    aliases: ['lipase'],
    biomarcadores: ['Lipase'],
  },
  {
    codigo: 'farmacogenomica',
    nome: 'Farmacogenômica',
    categoria: 'Molecular',
    aliases: ['farmacogenomica', 'farmacogenômica', 'pharmacogenomic', 'pharmacogenomics'],
    biomarcadores: ['Farmacogenômica'],
  },
];

export function obterExamePorCodigo(codigo: string) {
  return CATALOGO_EXAMES.find((exame) => exame.codigo === codigo);
}
