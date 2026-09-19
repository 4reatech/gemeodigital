import type { DocumentoPacienteApi } from './api';
import type { Paciente } from '../types/paciente';

export type StatusPrerequisito = 'presente' | 'ausente' | 'parcial' | 'desatualizado' | 'bloqueante';
export type ZonaConfiancaModelo = 'vermelha' | 'laranja' | 'amarela' | 'verde';
export type EstadoBotaoSimulacao = 0 | 1 | 2 | 3;

export type ItemPrerequisitoSimulacao = {
  id: string;
  titulo: string;
  status: StatusPrerequisito;
  detalhe: string;
  obrigatorio: boolean;
};

export type AvaliacaoGateSimulacao = {
  estado: EstadoBotaoSimulacao;
  estadoRotulo: string;
  mostrarBotao: boolean;
  botaoHabilitado: boolean;
  exigeConfirmacao: boolean;
  zonaConfianca: ZonaConfiancaModelo;
  confiancaRotulo: string;
  confiancaDescricao: string;
  bsa: number | null;
  clearanceCreatinina: number | null;
  camposClinicosFaltantes: string[];
  gruposUniversais: ItemPrerequisitoSimulacao[];
  requisitosModalidade: ItemPrerequisitoSimulacao[];
  requisitosTumor: ItemPrerequisitoSimulacao[];
  bloqueios: string[];
  avisos: string[];
  parametrosIndividualizados: string[];
  parametrosEstimados: string[];
};

type EvidenciaClinica = {
  nome: string;
  valor: number | null;
  valorTexto: string;
  unidade: string;
  documento: DocumentoPacienteApi;
  data: Date;
  texto: string;
};

const DIAS_ATUALIDADE_EXAME = 60;

function normalizar(valor: unknown) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '')
    .toLowerCase();
}

function textoLivre(valor: unknown) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function numero(valor: unknown) {
  const bruto = String(valor ?? '').trim();
  const match = bruto.match(/-?\d[\d.,]*/);
  if (!match) return null;
  let texto = match[0];
  if (texto.includes(',') && texto.includes('.')) {
    texto = texto.lastIndexOf(',') > texto.lastIndexOf('.')
      ? texto.replace(/\./g, '').replace(',', '.')
      : texto.replace(/,/g, '');
  } else if (texto.includes(',')) {
    texto = texto.replace(',', '.');
  } else if (/^-?\d{1,3}(?:\.\d{3})+$/.test(texto)) {
    texto = texto.replace(/\./g, '');
  }
  const parsed = Number(texto);
  return Number.isFinite(parsed) ? parsed : null;
}

function parseStructuredData(documento: DocumentoPacienteApi): Record<string, unknown> {
  const bruto = documento.structured_data;
  if (!bruto) return {};
  if (typeof bruto === 'string') {
    try {
      const parsed = JSON.parse(bruto);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
    } catch {
      return {};
    }
  }
  return bruto as Record<string, unknown>;
}

function dataDocumento(documento: DocumentoPacienteApi) {
  const dados = parseStructuredData(documento);
  const candidatos = [
    dados.data_coleta,
    dados.dataColeta,
    dados.data_exame,
    dados.dataExame,
    dados.data_resultado,
    dados.dataResultado,
    dados.exam_date,
    documento.processed_at,
    documento.uploaded_at,
  ];

  for (const valor of candidatos) {
    if (!valor) continue;
    const data = new Date(String(valor).includes('/') ? String(valor).split('/').reverse().join('-') : String(valor));
    if (!Number.isNaN(data.getTime())) return data;
  }
  return new Date(documento.uploaded_at);
}

function textoDocumento(documento: DocumentoPacienteApi) {
  return textoLivre([
    documento.file_name,
    documento.document_type,
    documento.clinical_summary,
    documento.extracted_text,
    JSON.stringify(documento.structured_data || {}),
    JSON.stringify(documento.extracted_biomarkers || []),
    JSON.stringify(documento.critical_findings || []),
  ].filter(Boolean).join(' '));
}

function evidencias(documentos: DocumentoPacienteApi[]) {
  return documentos.flatMap((documento) => {
    const data = dataDocumento(documento);
    return (documento.extracted_biomarkers || []).map((item) => {
      const nome = String(item.nome || item.name || item.exame_nome || '');
      const valorBruto = item.valor ?? item.value;
      return {
        nome,
        valor: numero(valorBruto),
        valorTexto: String(valorBruto ?? '-'),
        unidade: String(item.unidade || item.unit || ''),
        documento,
        data,
        texto: textoLivre([nome, item.exame_nome, item.exame_codigo, item.secao_categoria, valorBruto, item.unidade, item.status].join(' ')),
      };
    });
  });
}

function temTexto(documentos: DocumentoPacienteApi[], aliases: string[]) {
  const alvos = aliases.map(textoLivre);
  return documentos.some((documento) => {
    const texto = textoDocumento(documento);
    return alvos.some((alvo) => texto.includes(alvo));
  });
}

function buscarEvidencia(evids: EvidenciaClinica[], aliases: string[]) {
  const alvos = aliases.map(normalizar);
  return [...evids]
    .sort((a, b) => b.data.getTime() - a.data.getTime())
    .find((evidencia) => {
      const nome = normalizar([evidencia.nome, evidencia.texto].join(' '));
      return alvos.some((alvo) => nome.includes(alvo) || alvo.includes(nome));
    }) || null;
}

function buscarTextoOuEvidencia(documentos: DocumentoPacienteApi[], evids: EvidenciaClinica[], aliases: string[]) {
  return buscarEvidencia(evids, aliases) || (temTexto(documentos, aliases) ? true : null);
}

function estaDesatualizado(data?: Date | null) {
  if (!data) return false;
  const dias = (Date.now() - data.getTime()) / (24 * 60 * 60 * 1000);
  return dias > DIAS_ATUALIDADE_EXAME;
}

function itemStatus(
  id: string,
  titulo: string,
  obrigatorio: boolean,
  faltantes: string[],
  presentes: string[],
  dataMaisRecente?: Date | null,
  detalheExtra?: string,
): ItemPrerequisitoSimulacao {
  const status: StatusPrerequisito = faltantes.length
    ? presentes.length ? 'parcial' : 'ausente'
    : estaDesatualizado(dataMaisRecente) ? 'desatualizado' : 'presente';
  const detalhe = status === 'presente'
    ? [presentes.length ? `Presente: ${presentes.join(', ')}` : 'Presente', detalheExtra].filter(Boolean).join('. ')
    : status === 'desatualizado'
      ? `Presente, mas último registro tem mais de ${DIAS_ATUALIDADE_EXAME} dias.`
      : `Falta: ${faltantes.join(', ')}`;
  return { id, titulo, status, detalhe, obrigatorio };
}

function verificarGrupo(
  id: string,
  titulo: string,
  evids: EvidenciaClinica[],
  documentos: DocumentoPacienteApi[],
  requisitos: Array<{ label: string; aliases: string[] }>,
  obrigatorio = true,
) {
  const faltantes: string[] = [];
  const presentes: string[] = [];
  let dataMaisRecente: Date | null = null;

  for (const requisito of requisitos) {
    const evidencia = buscarTextoOuEvidencia(documentos, evids, requisito.aliases);
    if (evidencia) {
      presentes.push(requisito.label);
      if (evidencia !== true && (!dataMaisRecente || evidencia.data > dataMaisRecente)) dataMaisRecente = evidencia.data;
    } else {
      faltantes.push(requisito.label);
    }
  }

  return itemStatus(id, titulo, obrigatorio, faltantes, presentes, dataMaisRecente);
}

function calcularBsa(paciente: Paciente) {
  const peso = paciente.pesoKg;
  const altura = paciente.alturaCm;
  if (!peso || !altura) return null;
  return 0.007184 * (peso ** 0.425) * (altura ** 0.725);
}

function calcularClearance(paciente: Paciente, creatinina: EvidenciaClinica | null) {
  if (!creatinina?.valor || !paciente.idade || !paciente.pesoKg) return null;
  const fatorSexo = normalizar(paciente.sexo).includes('feminino') ? 0.85 : 1;
  const valor = ((140 - paciente.idade) * paciente.pesoKg) / (72 * creatinina.valor) * fatorSexo;
  return Number.isFinite(valor) ? valor : null;
}

function documentosImagem(documentos: DocumentoPacienteApi[]) {
  return documentos.filter((documento) => {
    const texto = textoDocumento(documento);
    return documento.document_type === 'imagem' || /(tomografia|ressonancia|petct|pet ct|dicom|recist|lesao|nodulo|metastase|imagem)/i.test(texto);
  });
}

function documentoAnatomopatologico(documentos: DocumentoPacienteApi[]) {
  return documentos.find((documento) => {
    const texto = textoDocumento(documento);
    return /(biopsia|anatomopatologico|histopatologico|patologia|ki67|ki-67|gleason|isup|grau oms|grau histologico)/i.test(texto);
  }) || null;
}

function marcadorObrigatorioPorTumor(paciente: Paciente) {
  const texto = textoLivre(`${paciente.diagnostico} ${paciente.subtipo}`);
  if (texto.includes('pulmao')) return [{ label: 'CEA', aliases: ['cea'] }];
  if (texto.includes('mama')) return [{ label: 'CA 15-3 ou CEA', aliases: ['ca 15-3', 'ca153', 'cea'] }];
  if (texto.includes('colorretal')) return [{ label: 'CEA', aliases: ['cea'] }];
  if (texto.includes('gastrico')) return [{ label: 'CEA + CA 72-4', aliases: ['cea', 'ca 72-4', 'ca724'] }];
  if (texto.includes('pancreas')) return [{ label: 'CA 19-9', aliases: ['ca 19-9', 'ca199'] }];
  if (texto.includes('prostata')) return [{ label: 'PSA', aliases: ['psa'] }];
  if (texto.includes('renal') || texto.includes('melanoma')) return [{ label: 'LDH', aliases: ['ldh', 'lactato desidrogenase'] }];
  return [{ label: 'CEA', aliases: ['cea'] }];
}

function tumorRequisitos(paciente: Paciente, documentos: DocumentoPacienteApi[], evids: EvidenciaClinica[]) {
  const texto = textoLivre(`${paciente.diagnostico} ${paciente.subtipo} ${paciente.modalidadePrincipal}`);
  const itens: ItemPrerequisitoSimulacao[] = [];
  const add = (id: string, titulo: string, requisitos: Array<{ label: string; aliases: string[] }>) => {
    itens.push(verificarGrupo(id, titulo, evids, documentos, requisitos, true));
  };

  if (texto.includes('pulmao')) {
    add('pulmao_molecular', 'Pulmão: painel molecular mínimo', [
      { label: 'EGFR', aliases: ['egfr'] },
      { label: 'ALK', aliases: ['alk'] },
      { label: 'KRAS', aliases: ['kras'] },
      { label: 'ROS1', aliases: ['ros1'] },
    ]);
  } else if (texto.includes('mama')) {
    add('mama_subtipo', 'Mama: subtipo molecular confirmado', [
      { label: 'ER', aliases: ['er', 'receptor estrogenio', 'estrogen receptor'] },
      { label: 'PR', aliases: ['pr', 'receptor progesterona', 'progesterone receptor'] },
      { label: 'Ki-67', aliases: ['ki-67', 'ki67'] },
      { label: 'HER2', aliases: ['her2'] },
    ]);
    if (texto.includes('triplo')) add('mama_brca', 'Mama triplo negativo: BRCA', [{ label: 'BRCA1/2', aliases: ['brca1', 'brca2', 'brca'] }]);
  } else if (texto.includes('melanoma')) {
    add('melanoma_braf', 'Melanoma: BRAF V600', [{ label: 'BRAF V600', aliases: ['braf v600', 'braf'] }]);
  } else if (texto.includes('renal')) {
    add('renal_imdc', 'Renal: componentes IMDC', [
      { label: 'Hemoglobina', aliases: ['hemoglobina'] },
      { label: 'Cálcio', aliases: ['calcio', 'cálcio'] },
      { label: 'Neutrófilos', aliases: ['neutrofilos', 'neutrófilos'] },
      { label: 'Plaquetas', aliases: ['plaquetas'] },
    ]);
  } else if (texto.includes('colorretal')) {
    add('colorretal_msi_ras', 'Colorretal: MSI/MMR + RAS', [
      { label: 'MSI/MMR', aliases: ['msi', 'mmr', 'mss', 'pmmr', 'dmmr'] },
      { label: 'KRAS', aliases: ['kras'] },
      { label: 'NRAS', aliases: ['nras'] },
    ]);
  } else if (texto.includes('gastrico')) {
    add('gastrico_base', 'Gástrico: HER2, PD-L1 CPS e marcadores', [
      { label: 'HER2', aliases: ['her2'] },
      { label: 'PD-L1 CPS', aliases: ['pd-l1 cps', 'pdl1 cps', 'cps'] },
      { label: 'CEA', aliases: ['cea'] },
      { label: 'CA 72-4', aliases: ['ca 72-4', 'ca724'] },
    ]);
  } else if (texto.includes('pancreas')) {
    add('pancreas_ca199', 'Pâncreas: CA 19-9 e bilirrubinas', [
      { label: 'CA 19-9', aliases: ['ca 19-9', 'ca199'] },
      { label: 'Bilirrubina total', aliases: ['bilirrubina total', 'bilirrubina'] },
    ]);
  } else if (texto.includes('prostata')) {
    add('prostata_base', 'Próstata: PSA, testosterona e osso', [
      { label: 'PSA', aliases: ['psa'] },
      { label: 'Testosterona', aliases: ['testosterona'] },
      { label: 'Avaliação óssea', aliases: ['cintilografia', 'psma pet', 'metastase ossea', 'fosfatase alcalina'] },
    ]);
  }

  return itens;
}

function modalidadeRequisitos(paciente: Paciente, documentos: DocumentoPacienteApi[], evids: EvidenciaClinica[]) {
  const modalidade = textoLivre(`${paciente.modalidadePrincipal} ${paciente.protocolo}`);
  const itens: ItemPrerequisitoSimulacao[] = [];

  if (modalidade.includes('imunoterapia') || modalidade.includes('pd1') || modalidade.includes('pdl1')) {
    itens.push(verificarGrupo('mod_imuno', 'Imunoterapia: eixo imune e irAE baseline', evids, documentos, [
      { label: 'PD-L1', aliases: ['pd-l1', 'pdl1'] },
      { label: 'TSH', aliases: ['tsh'] },
      { label: 'Glicose de jejum', aliases: ['glicose', 'glucose'] },
    ], true));
    itens.push(verificarGrupo('mod_imuno_cortisol', 'Imunoterapia: cortisol basal recomendado', evids, documentos, [
      { label: 'Cortisol basal', aliases: ['cortisol'] },
    ], false));
  }

  if (modalidade.includes('quimioterapia') || modalidade.includes('quimio')) {
    itens.push(verificarGrupo('mod_quimio', 'Quimioterapia: coagulação e dose renal', evids, documentos, [
      { label: 'TP', aliases: ['tp', 'tempo de protrombina'] },
      { label: 'TTPa', aliases: ['ttpa', 'tempo de tromboplastina'] },
      { label: 'Creatinina', aliases: ['creatinina'] },
    ], true));
    itens.push({
      id: 'mod_quimio_dpd',
      titulo: 'Fluoropirimidinas: DPD recomendado',
      status: temTexto(documentos, ['dpd', 'dihidropirimidina']) ? 'presente' : 'parcial',
      detalhe: temTexto(documentos, ['dpd', 'dihidropirimidina'])
        ? 'DPD registrado.'
        : 'Se o protocolo usar 5-FU ou capecitabina, registre DPD ou sinalize ausência.',
      obrigatorio: false,
    });
  }

  if (modalidade.includes('terapia alvo') || modalidade.includes('alvo') || modalidade.includes('parp') || modalidade.includes('anticorpo')) {
    const temAlvo = buscarTextoOuEvidencia(documentos, evids, ['egfr', 'alk', 'ros1', 'braf', 'her2', 'brca', 'kras', 'nras', 'msi', 'mmr']);
    itens.push({
      id: 'mod_alvo',
      titulo: 'Terapia alvo: alvo molecular confirmado',
      status: temAlvo ? 'presente' : 'bloqueante',
      detalhe: temAlvo
        ? 'Há evidência molecular registrada para conferir elegibilidade.'
        : 'Sem exame molecular correspondente ao alvo. Simulação de terapia alvo e clinicamente inválida.',
      obrigatorio: true,
    });
  }

  if (modalidade.includes('combinada') || modalidade.includes('+')) {
    itens.push(verificarGrupo('mod_combinada', 'Terapia combinada: painel de toxicidade ampliado', evids, documentos, [
      { label: 'Albumina', aliases: ['albumina'] },
      { label: 'Bilirrubinas', aliases: ['bilirrubina'] },
      { label: 'Função renal', aliases: ['creatinina', 'ureia'] },
      { label: 'Coagulograma', aliases: ['tp', 'ttpa', 'inr'] },
    ], true));
  }

  return itens;
}

function valorTexto(documentos: DocumentoPacienteApi[], evids: EvidenciaClinica[], aliases: string[]) {
  const evidencia = buscarEvidencia(evids, aliases);
  if (evidencia) return `${evidencia.valorTexto} ${evidencia.unidade}`.trim();
  return temTexto(documentos, aliases) ? 'registrado' : '';
}

function contemNegativo(texto: string, alvo: string) {
  const idx = texto.indexOf(alvo);
  if (idx < 0) return false;
  const janela = texto.slice(Math.max(0, idx - 40), idx + alvo.length + 60);
  return /(negativo|ausente|wild type|wild-type|nao detectado|não detectado|mss|pmmr)/i.test(janela);
}

function contemMutado(texto: string, alvo: string) {
  const idx = texto.indexOf(alvo);
  if (idx < 0) return false;
  const janela = texto.slice(Math.max(0, idx - 40), idx + alvo.length + 60);
  return /(mutado|mutacao|mutação|positivo|detectado|v600|amplificado|ihq 3)/i.test(janela);
}

function bloqueiosClinicos(paciente: Paciente, documentos: DocumentoPacienteApi[], evids: EvidenciaClinica[], clearance: number | null) {
  const bloqueios: string[] = [];
  const textoDocs = documentos.map(textoDocumento).join(' ');
  const protocolo = textoLivre(`${paciente.modalidadePrincipal} ${paciente.protocolo}`);
  const imuno = protocolo.includes('imunoterapia') || protocolo.includes('pd1') || protocolo.includes('pdl1');
  const quimio = protocolo.includes('quimio');

  if (imuno && /(mss|pmmr)/i.test(textoDocs)) bloqueios.push('MSS/pMMR confirmado com modalidade de imunoterapia.');
  if ((protocolo.includes('anti egfr') || protocolo.includes('cetuximabe') || protocolo.includes('panitumumabe')) && (contemMutado(textoDocs, 'kras') || contemMutado(textoDocs, 'nras'))) {
    bloqueios.push('KRAS ou NRAS mutado com terapia anti-EGFR.');
  }
  if ((protocolo.includes('braf') || protocolo.includes('mek')) && contemNegativo(textoDocs, 'braf')) bloqueios.push('BRAF V600 negativo com terapia alvo BRAF/MEK.');
  if ((protocolo.includes('her2') || protocolo.includes('trastuz') || protocolo.includes('pertuz')) && contemNegativo(textoDocs, 'her2')) bloqueios.push('HER2 negativo com terapia anti-HER2.');
  if ((protocolo.includes('hormonio') || protocolo.includes('hormonioterapia')) && contemNegativo(textoDocs, 'er')) bloqueios.push('ER negativo com hormonioterapia.');

  const bilirrubina = buscarEvidencia(evids, ['bilirrubina total', 'bilirrubina']);
  if (bilirrubina?.valor && bilirrubina.valor > 3.6 && /(irinotecano|docetaxel|etoposido)/i.test(protocolo)) {
    bloqueios.push('Bilirrubina total > 3x LSN com irinotecano, docetaxel ou etoposido.');
  }
  if (clearance !== null && clearance < 30 && /(cisplatina|cisplatin)/i.test(protocolo)) bloqueios.push('Clearance de creatinina < 30 mL/min com cisplatina.');

  const neutrofilos = buscarEvidencia(evids, ['neutrofilos absoluto', 'neutrofilos abs', 'neutrofilos']);
  if (quimio && neutrofilos?.valor && neutrofilos.valor < 1000) bloqueios.push('Neutropenia pre-ciclo detectada: ANC < 1.000/uL.');

  const plaquetas = buscarEvidencia(evids, ['plaquetas', 'platelets']);
  if (quimio && plaquetas?.valor && plaquetas.valor < 75000) bloqueios.push('Plaquetas < 75.000/uL com quimioterapia mielossupressora.');

  return bloqueios;
}

function minimoLinhasAnteriores(paciente: Paciente) {
  const linha = normalizar(paciente.linhaTratamento || paciente.protocolo);
  if (linha.includes('3l')) return 2;
  if (linha.includes('2l') || linha.includes('recidivaposadjuvancia')) return 1;
  if (linha.includes('ensaioclinico') && paciente.recebeuTratamentoSistemicoAnterior) return 1;
  return 0;
}

function historicoEstruturadoCompleto(paciente: Paciente, minimo: number) {
  const tratamentos = paciente.tratamentosAnteriores || [];
  if (tratamentos.length < minimo) return false;
  return tratamentos.slice(0, minimo).every((tratamento) => (
    tratamento.protocolo.trim().length >= 3
    && tratamento.motivoEncerramento.trim().length >= 3
  ));
}

function camposClinicosFaltantes(paciente: Paciente) {
  const faltantes: string[] = [];
  if (!paciente.intencaoTerapeutica) faltantes.push('Intenção terapêutica');
  if (!paciente.modalidadePrincipal) faltantes.push('Modalidade principal');
  if (!paciente.linhaTratamento) faltantes.push('Linha de tratamento');
  if (!Number.isFinite(paciente.ecog) || paciente.ecog < 0 || paciente.ecog > 4) faltantes.push('ECOG');
  if (!paciente.pesoKg) faltantes.push('Peso');
  if (!paciente.alturaCm) faltantes.push('Altura');
  if (!paciente.dataDiagnostico) faltantes.push('Data do diagnóstico original');
  const minimoHistorico = minimoLinhasAnteriores(paciente);
  if (minimoHistorico > 0) {
    const possuiHistoricoEstruturado = Boolean(paciente.tratamentosAnteriores?.length);
    const legadoCompleto = Boolean(paciente.historicoLinhasAnteriores && paciente.motivoTrocaLinha);
    if (possuiHistoricoEstruturado && !historicoEstruturadoCompleto(paciente, minimoHistorico)) {
      faltantes.push(`Histórico terapêutico estruturado (${minimoHistorico} linha${minimoHistorico > 1 ? 's' : ''} anterior${minimoHistorico > 1 ? 'es' : ''})`);
    } else if (!possuiHistoricoEstruturado && !legadoCompleto) {
      faltantes.push('Histórico terapêutico anterior');
    }
  }
  if (normalizar(paciente.linhaTratamento).includes('recidivaposadjuvancia') && !paciente.tempoRecidivaAdjuvanciaMeses) faltantes.push('Tempo até recidiva pós-adjuvância');
  return faltantes;
}

function avaliarImagem(documentos: DocumentoPacienteApi[]) {
  const imagens = documentosImagem(documentos).sort((a, b) => dataDocumento(b).getTime() - dataDocumento(a).getTime());
  if (imagens.length >= 2) {
    return {
      id: 'imagem_trajetoria',
      titulo: 'Imagem com trajetória',
      status: estaDesatualizado(dataDocumento(imagens[0])) ? 'desatualizado' : 'presente',
      detalhe: `${imagens.length} imagem(ns) registradas. r pode ser individualizado por trajetória.`,
      obrigatorio: true,
    } satisfies ItemPrerequisitoSimulacao;
  }
  if (imagens.length === 1) {
    return {
      id: 'imagem_trajetoria',
      titulo: 'Imagem com trajetória',
      status: 'parcial',
      detalhe: 'Uma imagem presente. r ainda estimado por médias populacionais até segunda imagem.',
      obrigatorio: true,
    } satisfies ItemPrerequisitoSimulacao;
  }
  return {
    id: 'imagem_trajetoria',
    titulo: 'Imagem com trajetória',
    status: 'ausente',
    detalhe: 'Falta imagem atual do sítio tumoral.',
    obrigatorio: true,
  } satisfies ItemPrerequisitoSimulacao;
}

function avaliacaoAnatomopatologica(documentos: DocumentoPacienteApi[]): ItemPrerequisitoSimulacao {
  const doc = documentoAnatomopatologico(documentos);
  if (!doc) {
    return {
      id: 'anatomopatologico',
      titulo: 'Diagnóstico anatomopatológico com grau',
      status: 'ausente',
      detalhe: 'Falta laudo de biópsia/peça cirúrgica com grau, Ki-67, Gleason ou OMS.',
      obrigatorio: true,
    } satisfies ItemPrerequisitoSimulacao;
  }
  const texto = textoDocumento(doc);
  const temGrau = /(ki67|ki-67|gleason|isup|grau oms|grau histologico|grau)/i.test(texto);
  return {
    id: 'anatomopatologico',
    titulo: 'Diagnóstico anatomopatológico com grau',
    status: temGrau ? 'presente' : 'parcial',
    detalhe: temGrau ? `${doc.file_name} contem dado de grau/proliferação.` : `${doc.file_name} sugere anatomopatológico, mas grau não foi localizado.`,
    obrigatorio: true,
  };
}

function zonaConfianca(
  grupos: ItemPrerequisitoSimulacao[],
  modalidade: ItemPrerequisitoSimulacao[],
  tumor: ItemPrerequisitoSimulacao[],
  bloqueios: string[],
  documentos: DocumentoPacienteApi[],
) {
  if (bloqueios.length) return 'vermelha';
  if (grupos.some((item) => item.status === 'ausente' || item.status === 'bloqueante')) return 'vermelha';
  if (modalidade.some((item) => item.status === 'bloqueante')) return 'vermelha';
  if (grupos.some((item) => item.status === 'parcial' || item.status === 'desatualizado')) return 'laranja';
  if (modalidade.some((item) => item.obrigatorio && (item.status === 'ausente' || item.status === 'parcial' || item.status === 'desatualizado'))) return 'laranja';
  if (tumor.some((item) => item.status === 'ausente' || item.status === 'parcial' || item.status === 'desatualizado')) return 'laranja';
  if (documentos.length >= 3) return 'verde';
  return 'amarela';
}

export function avaliarGateSimulacao(paciente: Paciente, documentosRecebidos: DocumentoPacienteApi[]): AvaliacaoGateSimulacao {
  const documentos = documentosRecebidos.filter((documento) => {
    const flag = parseStructuredData(documento).contributes_to_patient_model;
    return flag !== false && flag !== 'false';
  });
  const evids = evidencias(documentos);
  const bsa = paciente.bsa || calcularBsa(paciente);
  const creatinina = buscarEvidencia(evids, ['creatinina']);
  const clearance = calcularClearance(paciente, creatinina);

  const gruposUniversais: ItemPrerequisitoSimulacao[] = [
    verificarGrupo('hematologico', 'Hematológico completo', evids, documentos, [
      { label: 'Hemoglobina', aliases: ['hemoglobina', 'hb'] },
      { label: 'Leucócitos', aliases: ['leucocitos', 'leucócitos', 'wbc'] },
      { label: 'Neutrófilos', aliases: ['neutrofilos', 'neutrófilos'] },
      { label: 'Linfócitos', aliases: ['linfocitos', 'linfócitos'] },
      { label: 'Plaquetas', aliases: ['plaquetas', 'platelets'] },
    ]),
    verificarGrupo('renal', 'Função renal completa', evids, documentos, [
      { label: 'Creatinina', aliases: ['creatinina'] },
      { label: 'Ureia', aliases: ['ureia'] },
    ], true, ),
    verificarGrupo('hepática', 'Função hepática completa', evids, documentos, [
      { label: 'ALT/TGP', aliases: ['alt', 'tgp'] },
      { label: 'AST/TGO', aliases: ['ast', 'tgo'] },
      { label: 'GGT', aliases: ['ggt', 'gama gt'] },
      { label: 'Bilirrubina total', aliases: ['bilirrubina total', 'bilirrubina'] },
      { label: 'Bilirrubina direta', aliases: ['bilirrubina direta'] },
      { label: 'Fosfatase alcalina', aliases: ['fosfatase alcalina', 'fal'] },
      { label: 'Albumina', aliases: ['albumina'] },
    ]),
    verificarGrupo('lise_metabolico', 'Lise tumoral e metabólico', evids, documentos, [
      { label: 'LDH', aliases: ['ldh', 'lactato desidrogenase'] },
      { label: 'Ácido úrico', aliases: ['acido urico', 'ácido úrico'] },
      { label: 'Cálcio', aliases: ['calcio', 'cálcio'] },
      { label: 'Fósforo', aliases: ['fosforo', 'fósforo'] },
    ]),
    avaliarImagem(documentos),
    avaliacaoAnatomopatologica(documentos),
    verificarGrupo('marcador_tumoral', 'Marcador tumoral específico', evids, documentos, marcadorObrigatorioPorTumor(paciente)),
  ];

  const requisitosModalidade = modalidadeRequisitos(paciente, documentos, evids);
  const requisitosTumor = tumorRequisitos(paciente, documentos, evids);
  const bloqueios = bloqueiosClinicos(paciente, documentos, evids, clearance);

  requisitosModalidade.forEach((item) => {
    if (item.status === 'bloqueante') bloqueios.push(item.detalhe);
  });

  const camposFaltantes = camposClinicosFaltantes(paciente);
  const zona = camposFaltantes.length
    ? 'vermelha'
    : zonaConfianca(gruposUniversais, requisitosModalidade, requisitosTumor, bloqueios, documentos);

  const requisitosUniversaisAusentes = gruposUniversais.filter((item) =>
    item.status === 'ausente' || item.status === 'bloqueante',
  );
  const imagemParcial = gruposUniversais.find((item) => item.id === 'imagem_trajetoria')?.status === 'parcial';
  const pendenciasModalidade = requisitosModalidade.filter((item) =>
    item.obrigatorio && (item.status === 'ausente' || item.status === 'parcial' || item.status === 'desatualizado' || item.status === 'bloqueante'),
  );
  const pendenciasTumor = requisitosTumor.filter((item) => item.status !== 'presente');

  const estado: EstadoBotaoSimulacao = camposFaltantes.length
    ? 0
    : bloqueios.length || requisitosUniversaisAusentes.length
      ? 1
      : imagemParcial || pendenciasModalidade.length || pendenciasTumor.length || zona === 'laranja'
        ? 2
        : 3;

  const modalidadeTexto = textoLivre(`${paciente.modalidadePrincipal} ${paciente.protocolo}`);
  const avisos: string[] = [];
  const gruposDesatualizados = gruposUniversais.filter((item) => item.status === 'desatualizado');
  if (gruposDesatualizados.length) {
    avisos.push(`Exames presentes, mas desatualizados: ${gruposDesatualizados.map((item) => item.titulo).join(', ')}. Confirme a validade clínica antes de simular.`);
  }
  if (imagemParcial) avisos.push('Taxa de crescimento tumoral (r) estimada por médias populacionais; segunda imagem recalibra automaticamente.');
  if (modalidadeTexto.includes('observacao ativa')) avisos.push('Observação ativa: cálculos relacionados a tratamento sistêmico ficam inativos.');
  if (normalizar(paciente.linhaTratamento).includes('ensaioclinico')) avisos.push('Ensaio clínico ativo: PK/PD do agente experimental tem confiança limitada.');
  if (normalizar(paciente.intencaoTerapeutica).includes('adjuvante')) avisos.push('Contexto adjuvante: sem doença mensurável, modelo opera em vigilância de micrometástases.');
  if (normalizar(paciente.linhaTratamento).includes('3l')) avisos.push('Paciente em 3L+: hemograma tem peso aumentado no Score de Confluência.');
  if (paciente.ecog >= 2 && normalizar(paciente.intencaoTerapeutica).includes('paliativa')) avisos.push('Intenção paliativa com ECOG >= 2: limiares de toxicidade ficam mais conservadores.');

  const parametrosIndividualizados = [
    bsa ? `BSA ${bsa.toFixed(2)} m² por peso/altura` : '',
    clearance ? `Clearance estimado ${clearance.toFixed(0)} mL/min` : '',
    valorTexto(documentos, evids, ['neutrofilos']) ? `Eixo imune: neutrófilos ${valorTexto(documentos, evids, ['neutrofilos'])}` : '',
    valorTexto(documentos, evids, ['linfocitos']) ? `Eixo imune: linfócitos ${valorTexto(documentos, evids, ['linfocitos'])}` : '',
    valorTexto(documentos, evids, ['ldh']) ? `Carga tumoral: LDH ${valorTexto(documentos, evids, ['ldh'])}` : '',
  ].filter(Boolean);

  const parametrosEstimados = [
    imagemParcial || !documentosImagem(documentos).length ? 'r tumoral por médias populacionais' : '',
    !documentoAnatomopatologico(documentos) ? 'velocidade proliferativa por média do tipo tumoral' : '',
    !bsa ? 'BSA ausente; PK/PD não individualizado' : '',
    !clearance ? 'clearance renal ausente; platinas/metotrexato não individualizados' : '',
  ].filter(Boolean);

  const confiancaRotulo: Record<ZonaConfiancaModelo, string> = {
    vermelha: 'Confiança insuficiente para uso clínico',
    laranja: 'Confiança parcial',
    amarela: 'Confiança boa, em construção',
    verde: 'Alta confiança',
  };
  const confiancaDescricao: Record<ZonaConfiancaModelo, string> = {
    vermelha: 'Parâmetros críticos ausentes, bloqueantes ou não individualizados. Use apenas como tendência se a simulação for permitida.',
    laranja: 'Mínimos principais em andamento, mas há parâmetro estimado ou exame específico ausente.',
    amarela: 'Dados mínimos presentes e trajetória individualizável; falta calibração seriada mais longa.',
    verde: 'Dados mínimos e recomendados presentes com histórico seriado suficiente para calibrar o modelo.',
  };

  return {
    estado,
    estadoRotulo: estado === 0
      ? 'Cadastro incompleto'
      : estado === 1
        ? 'Dados clínicos presentes, exames insuficientes'
        : estado === 2
          ? 'Mínimos atendidos com confiança parcial'
          : 'Pronto para simular',
    mostrarBotao: estado !== 0,
    botaoHabilitado: estado >= 2 && bloqueios.length === 0,
    exigeConfirmacao: estado >= 2,
    zonaConfianca: zona,
    confiancaRotulo: confiancaRotulo[zona],
    confiancaDescricao: confiancaDescricao[zona],
    bsa: bsa || null,
    clearanceCreatinina: clearance,
    camposClinicosFaltantes: camposFaltantes,
    gruposUniversais,
    requisitosModalidade,
    requisitosTumor,
    bloqueios,
    avisos,
    parametrosIndividualizados,
    parametrosEstimados,
  };
}
