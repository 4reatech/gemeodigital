function normalizeText(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function asArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value !== "string") return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function normalizePriorTreatments(demographics = {}) {
  const structured = asArray(demographics.previous_treatments)
    .filter((item) => item && typeof item === "object" && !Array.isArray(item))
    .map((item, index) => ({
      lineNumber: Number(item.line_number || index + 1),
      regimen: String(item.regimen || "").trim(),
      startedAt: item.started_at || null,
      endedAt: item.ended_at || null,
      cycles: Number(item.cycles || 0) || null,
      bestResponse: item.best_response || null,
      discontinuationReason: String(item.discontinuation_reason || "").trim(),
      relevantToxicity: String(item.relevant_toxicity || "").trim() || null,
      source: "structured_registration"
    }));

  if (structured.length) return structured;
  const legacyHistory = String(demographics.previous_lines_history || "").trim();
  if (!legacyHistory) return [];
  return [{
    lineNumber: 1,
    regimen: legacyHistory,
    startedAt: null,
    endedAt: null,
    cycles: null,
    bestResponse: null,
    discontinuationReason: String(demographics.previous_line_change_reason || "").trim(),
    relevantToxicity: null,
    source: "legacy_free_text"
  }];
}

export function expectedPriorTreatmentLines(currentTreatmentLine, demographics = {}) {
  const line = normalizeText(currentTreatmentLine || demographics.treatment_line);
  if (line.includes("3l")) return 2;
  if (line.includes("2l") || line.includes("recidiva pos-adjuvancia")) return 1;
  if (line.includes("ensaio clinico") && demographics.had_prior_systemic_treatment === true) return 1;
  return 0;
}

export function buildPriorTreatmentContext(demographics = {}, currentTreatmentLine = "") {
  const treatments = normalizePriorTreatments(demographics);
  const expectedLines = expectedPriorTreatmentLines(currentTreatmentLine, demographics);
  const completeLines = treatments.filter((item) => item.regimen.length >= 3 && item.discontinuationReason.length >= 3);
  const progressionCount = treatments.filter((item) => normalizeText(item.discontinuationReason).includes("progressao")).length;
  const toxicityCount = treatments.filter((item) => normalizeText(item.discontinuationReason).includes("toxicidade")).length;
  const alphaMultiplier = progressionCount
    ? Math.min(1.25, 1.15 + Math.max(0, progressionCount - 1) * 0.05)
    : 1;

  return {
    treatments,
    expectedLines,
    completeLines: completeLines.length,
    complete: expectedLines === 0 || completeLines.length >= expectedLines || treatments.some((item) => item.source === "legacy_free_text" && item.discontinuationReason),
    progressionCount,
    toxicityCount,
    alphaMultiplier,
    adjustmentMethod: progressionCount
      ? "Heurística interna documentada: aumento de alpha entre 15% e 25% quando a troca anterior ocorreu por progressão."
      : "Nenhum ajuste de alpha por progressão anterior.",
    limitations: [
      treatments.some((item) => item.source === "legacy_free_text") ? "Histórico legado sem separação por linha." : null,
      expectedLines > completeLines.length ? "Quantidade de linhas anteriores completas abaixo do esperado para a linha atual." : null,
      toxicityCount > 0 ? "Toxicidade anterior registrada; função orgânica e reserva medular atuais devem prevalecer sobre inferências históricas." : null
    ].filter(Boolean)
  };
}
