export function buildRegulatoryMetadata({ algorithmVersion = "3.0.0-rfc003", scientificVersion = "RFC-003", clinicalVersion = "prototype-research" } = {}) {
  return {
    algorithm_version: algorithmVersion,
    scientific_version: scientificVersion,
    clinical_version: clinicalVersion,
    reproducibility: {
      requires_seed: true,
      stores_formula_versions: true,
      stores_parameter_provenance: true,
      stores_model_version: true
    },
    lgpd: {
      data_minimization: "Somente dados clínicos necessarios ao gêmeo digital devem ser usados.",
      purpose: "Apoio a pesquisa translacional e discussao clínica, sem decisão automatizada final.",
      sensitive_health_data: true,
      audit_required: true
    },
    samd: {
      status: "research_prototype_not_certified_samd",
      intended_use: "Apoio visual e matematico; não substitui julgamento médico.",
      human_oversight_required: true
    },
    iso_14971: {
      risk_management_status: "metadata_ready_risk_controls_not_formally_validated",
      primary_risks: ["overreliance", "incorrect_extraction", "model_miscalibration", "data_drift"]
    },
    iec_62304: {
      lifecycle_status: "prototype",
      software_item: "OncoNexo Digital Twin",
      change_control: "git_commit_required"
    },
    generated_at: new Date().toISOString()
  };
}
