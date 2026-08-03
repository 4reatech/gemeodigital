export const TREATMENT_CATALOG_VERSION = "2026.07.10-research-catalog-v1";

export const TREATMENT_EVIDENCE_SOURCES = Object.freeze({
  anvisa_bulario: {
    id: "anvisa_bulario",
    title: "Bulário Eletrônico da Anvisa",
    publisher: "Agência Nacional de Vigilância Sanitária",
    sourceType: "regulatory_label",
    jurisdiction: "BR",
    url: "https://www.gov.br/anvisa/pt-br/assuntos/medicamentos/bulas-e-rotulos/bulas-e-rotulos"
  },
  conitec_ddt_oncology: {
    id: "conitec_ddt_oncology",
    title: "Diretrizes Diagnósticas e Terapêuticas em Oncologia",
    publisher: "Ministério da Saúde / CONITEC",
    sourceType: "public_guideline",
    jurisdiction: "BR",
    url: "https://www.gov.br/conitec/pt-br/assuntos/avaliacao-de-tecnologias-em-saude/protocolos-clinicos-e-diretrizes-terapeuticas/ddt"
  },
  nci_pdq_adult: {
    id: "nci_pdq_adult",
    title: "PDQ Adult Cancer Treatment Summaries",
    publisher: "National Cancer Institute",
    sourceType: "peer_reviewed_evidence_summary",
    jurisdiction: "US",
    url: "https://www.cancer.gov/publications/pdq/information-summaries/adult-treatment"
  },
  nci_breast_pdq: {
    id: "nci_breast_pdq",
    title: "Breast Cancer Treatment (PDQ) - Health Professional Version",
    publisher: "National Cancer Institute",
    sourceType: "peer_reviewed_evidence_summary",
    jurisdiction: "US",
    url: "https://www.cancer.gov/types/breast/hp/breast-treatment-pdq"
  },
  nci_drug_dictionary: {
    id: "nci_drug_dictionary",
    title: "NCI Drug Dictionary",
    publisher: "National Cancer Institute",
    sourceType: "terminology",
    jurisdiction: "US",
    url: "https://www.cancer.gov/publications/dictionaries/cancer-drug"
  },
  fda_oncology_labels: {
    id: "fda_oncology_labels",
    title: "Oncology Prescription Drug Labeling",
    publisher: "U.S. Food and Drug Administration",
    sourceType: "regulatory_label",
    jurisdiction: "US",
    url: "https://www.fda.gov/about-fda/oncology-center-excellence/about-oncology-prescription-drug-labeling"
  },
  nci_ctcae_v5: {
    id: "nci_ctcae_v5",
    title: "Common Terminology Criteria for Adverse Events v5.0",
    publisher: "National Cancer Institute",
    sourceType: "toxicity_terminology",
    jurisdiction: "INTL",
    url: "https://ctep.cancer.gov/protocoldevelopment/electronic_applications/ctc.htm"
  }
});

const CANCER_SOURCE_IDS = {
  mama: ["nci_breast_pdq"],
  pulmao: ["nci_pdq_adult"],
  melanoma: ["nci_pdq_adult"],
  renal: ["nci_pdq_adult"],
  colorretal: ["nci_pdq_adult"],
  gastrico: ["nci_pdq_adult"],
  pancreas: ["nci_pdq_adult"],
  prostata: ["nci_pdq_adult"],
  outro: ["nci_pdq_adult"],
  todos: ["nci_pdq_adult"]
};

function uniqueSources(ids) {
  return [...new Set(ids)]
    .map((id) => TREATMENT_EVIDENCE_SOURCES[id])
    .filter(Boolean)
    .map((source) => ({ ...source }));
}

export function treatmentEvidenceFor({ cancers = [], evidenceSources = [], reviewedAt = null } = {}) {
  const cancerSpecificIds = cancers.flatMap((cancer) => CANCER_SOURCE_IDS[cancer] || []);
  const sources = uniqueSources([
    "anvisa_bulario",
    "conitec_ddt_oncology",
    ...cancerSpecificIds,
    "nci_drug_dictionary",
    "fda_oncology_labels",
    "nci_ctcae_v5"
  ]);

  const customSources = evidenceSources
    .filter((source) => source?.title && source?.url)
    .map((source, index) => ({
      id: source.id || `protocol_source_${index + 1}`,
      title: source.title,
      publisher: source.publisher || "Fonte informada no protocolo",
      sourceType: source.sourceType || "clinical_evidence",
      jurisdiction: source.jurisdiction || "UNSPECIFIED",
      url: source.url,
      accessedAt: source.accessedAt || null
    }));

  return {
    catalogVersion: TREATMENT_CATALOG_VERSION,
    sourceKind: "curated",
    clinicalEvidenceLevel: "CURATED_REFERENCE",
    modelEvidenceLevel: "LEVEL_D",
    validationStatus: "research_only_not_clinically_validated",
    reviewStatus: reviewedAt ? "clinically_reviewed" : "pending_formal_specialist_review",
    reviewedAt,
    regulatoryStatus: "verify_current_anvisa_label_and_local_access",
    sources: [...customSources, ...sources],
    limitations: [
      "A presença no catálogo não equivale a indicação para um paciente específico.",
      "Registro, bula, diretriz, linha terapêutica e acesso devem ser verificados na jurisdição e instituição atuais.",
      "Os coeficientes PK/PD e de resposta do Gêmeo Digital são hipóteses de pesquisa e não eficácia clínica validada."
    ]
  };
}

export function treatmentCatalogSummary(treatments = []) {
  return {
    version: TREATMENT_CATALOG_VERSION,
    total: treatments.length,
    curated: treatments.filter((item) => item.sourceKind !== "custom").length,
    custom: treatments.filter((item) => item.sourceKind === "custom").length,
    pendingFormalReview: treatments.filter((item) => item.reviewStatus === "pending_formal_specialist_review").length,
    statement: "Catálogo de referência para pesquisa. Não é prescrição, diretriz institucional nem biblioteca oficialmente validada."
  };
}
