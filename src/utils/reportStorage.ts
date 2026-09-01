import type { Relatorio } from '../types/relatorio';
import { saveClinicalReport, type ClinicalReportInput } from './api';
import { readUserStorage, writeUserStorage } from './userStorage';

const RELATORIOS_STORAGE_KEY = 'gemeo-relatorios';
export const RELATORIOS_STORAGE_EVENT = 'onconexo:relatorios-atualizados';

export type RelatorioLocal = Relatorio & {
  auditSnapshot?: Record<string, unknown>;
};

function readStorageKey(key: string) {
  if (typeof window === 'undefined') return [];
  try {
    const value = window.localStorage.getItem(key);
    const parsed = value ? JSON.parse(value) : [];
    return Array.isArray(parsed) ? parsed as RelatorioLocal[] : [];
  } catch {
    return [];
  }
}

function writeStorageKey(key: string, relatorios: RelatorioLocal[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(key, JSON.stringify(relatorios));
}

function mergeRelatorios(...listas: RelatorioLocal[][]) {
  const byId = new Map<string, RelatorioLocal>();
  listas.flat().forEach((item) => {
    if (!item?.id) return;
    byId.set(item.id, { ...byId.get(item.id), ...item });
  });
  return Array.from(byId.values());
}

function notifyRelatoriosAtualizados(total: number) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(RELATORIOS_STORAGE_EVENT, { detail: { total } }));
}

export function readRelatoriosLocais() {
  const porUsuario = readUserStorage<RelatorioLocal[] | unknown>(RELATORIOS_STORAGE_KEY, []);
  const compartilhados = readStorageKey(RELATORIOS_STORAGE_KEY);
  return mergeRelatorios(compartilhados, Array.isArray(porUsuario) ? porUsuario : []);
}

export function writeRelatoriosLocais(relatorios: RelatorioLocal[]) {
  writeUserStorage(RELATORIOS_STORAGE_KEY, relatorios);
  writeStorageKey(RELATORIOS_STORAGE_KEY, relatorios);
}

export function upsertRelatorioLocal(relatorio: RelatorioLocal) {
  const atuais = readRelatoriosLocais();
  const semDuplicado = atuais.filter((item) => item.id !== relatorio.id);
  const atualizados = [relatorio, ...semDuplicado];
  writeRelatoriosLocais(atualizados);
  notifyRelatoriosAtualizados(atualizados.length);
  return atualizados;
}

export async function persistirRelatorio(relatorio: RelatorioLocal) {
  const input: ClinicalReportInput = {
    patient_id: relatorio.pacienteId || null,
    simulation_id: relatorio.simulationId || null,
    title: relatorio.titulo,
    period: relatorio.periodo,
    status: relatorio.status,
    origin: relatorio.origem || 'manual',
    model_version: relatorio.modelVersion || null,
    result_checksum: relatorio.checksum || null,
    audit_snapshot: relatorio.auditSnapshot || {},
    generated_at: relatorio.generatedAt,
  };
  const persisted = await saveClinicalReport(input);
  upsertRelatorioLocal(persisted);
  return persisted;
}
