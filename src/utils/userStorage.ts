import { getUsuarioSessao } from './session';

export function userStorageKey(key: string) {
  return `${key}:${getUsuarioSessao()?.id || 'anonimo'}`;
}

export function readUserStorage<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(userStorageKey(key));
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeUserStorage<T>(key: string, value: T) {
  localStorage.setItem(userStorageKey(key), JSON.stringify(value));
}
