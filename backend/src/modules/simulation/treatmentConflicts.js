export function treatmentConflictGroup(treatment) {
  const text = `${treatment?.code || treatment?.id || ''} ${treatment?.name || treatment?.nome || ''} ${treatment?.mechanism || treatment?.descricao || ''} ${treatment?.indication || treatment?.indicacao || ''}`.toLowerCase();
  if (/sotorasibe|adagrasibe|kras g12c/.test(text)) return 'kras_g12c';
  if (/pembro|nivolumabe|atezolizumabe|durvalumabe|anti-pd-1|anti-pd-l1/.test(text) && !/ipilimumabe|ctla/.test(text)) return 'pd1_pdl1';
  if (/osimertinibe|erlotinibe|gefitinibe|afatinibe|egfr/.test(text)) return 'egfr_tki';
  if (/alectinibe|lorlatinibe|brigatinibe|crizotinibe|alk/.test(text)) return 'alk_tki';
  return '';
}

export function treatmentConflictReason(current, next) {
  const nextGroup = treatmentConflictGroup(next);
  if (!nextGroup) return '';
  const conflict = current.find((item) => treatmentConflictGroup(item) === nextGroup);
  if (!conflict) return '';

  const nextName = next.name || next.nome || 'O tratamento selecionado';
  const conflictName = conflict.name || conflict.nome || 'o tratamento já selecionado';
  if (nextGroup === 'pd1_pdl1') {
    return `${nextName} e ${conflictName} são alternativas de checkpoint PD-1/PD-L1; escolha apenas uma ou use um protocolo combinado já cadastrado.`;
  }
  if (nextGroup === 'kras_g12c') {
    return `${nextName} e ${conflictName} são alternativas KRAS G12C; simule uma por vez.`;
  }
  return `${nextName} e ${conflictName} pertencem ao mesmo grupo terapêutico; simule uma alternativa por vez.`;
}

export function findTreatmentConflict(selected) {
  for (let index = 0; index < selected.length; index += 1) {
    const reason = treatmentConflictReason(selected.slice(0, index), selected[index]);
    if (reason) return reason;
  }
  return '';
}
