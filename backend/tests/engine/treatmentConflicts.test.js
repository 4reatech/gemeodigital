import { findTreatmentConflict, treatmentConflictGroup, treatmentConflictReason } from '../../src/modules/simulation/treatmentConflicts.js';

describe('treatment conflicts', () => {
  test('groups mutually exclusive checkpoint alternatives', () => {
    const pembrolizumab = { code: 'pembro_mono', name: 'Pembrolizumabe', mechanism: 'Anti-PD-1' };
    const nivolumab = { code: 'nivo_mono', name: 'Nivolumabe', mechanism: 'Anti-PD-1' };

    expect(treatmentConflictGroup(pembrolizumab)).toBe('pd1_pdl1');
    expect(treatmentConflictReason([pembrolizumab], nivolumab)).toContain('escolha apenas uma');
    expect(findTreatmentConflict([pembrolizumab, nivolumab])).toContain('Pembrolizumabe');
  });

  test('does not block a registered combined checkpoint protocol', () => {
    const combined = { code: 'nivo_ipi_melanoma', name: 'Nivolumabe + Ipilimumabe', mechanism: 'Anti-PD-1 + anti-CTLA-4' };
    const chemotherapy = { code: 'carbo_pacli', name: 'Carboplatina + Paclitaxel', mechanism: 'Quimioterapia' };

    expect(treatmentConflictGroup(combined)).toBe('');
    expect(findTreatmentConflict([combined, chemotherapy])).toBe('');
  });

  test('blocks alternatives from the same targeted-therapy group', () => {
    const osimertinib = { code: 'osimertinibe', name: 'Osimertinibe', mechanism: 'EGFR TKI' };
    const erlotinib = { code: 'erlotinibe', name: 'Erlotinibe', mechanism: 'EGFR TKI' };

    expect(treatmentConflictReason([osimertinib], erlotinib)).toContain('mesmo grupo terapêutico');
  });
});
