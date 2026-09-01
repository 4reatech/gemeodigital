import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

/* eslint-disable react-refresh/only-export-components -- provider, tipo e hook formam uma API única. */

export type TemaVisual = 'claro' | 'escuro' | 'alto-contraste';

const CHAVE_ARMAZENAMENTO = 'gemeo-tema-visual';

type ValorContextoTema = {
  tema: TemaVisual;
  setTema: (tema: TemaVisual) => void;
};

const TemaVisualContext = createContext<ValorContextoTema | null>(null);

function lerTemaSalvo(): TemaVisual {
  try {
    const salvo = localStorage.getItem(CHAVE_ARMAZENAMENTO);
    if (salvo === 'escuro' || salvo === 'alto-contraste' || salvo === 'claro') return salvo;
  } catch {
    /* ignorado — modo privado ou storage indisponível */
  }
  return 'claro';
}

/* Fornece tema global (claro, escuro, alto contraste) com persistência em localStorage */
export function TemaVisualProvider({ children }: { children: ReactNode }) {
  const [tema, setTemaEstado] = useState<TemaVisual>(lerTemaSalvo);

  useEffect(() => {
    document.documentElement.setAttribute('data-tema', tema);
    try {
      localStorage.setItem(CHAVE_ARMAZENAMENTO, tema);
    } catch {
      /* ignorado */
    }
  }, [tema]);

  const setTema = useCallback((novo: TemaVisual) => setTemaEstado(novo), []);

  const valor = useMemo(() => ({ tema, setTema }), [tema, setTema]);

  return <TemaVisualContext.Provider value={valor}>{children}</TemaVisualContext.Provider>;
}

export function useTemaVisual() {
  const ctx = useContext(TemaVisualContext);
  if (!ctx) throw new Error('useTemaVisual deve ser usado dentro de TemaVisualProvider');
  return ctx;
}
