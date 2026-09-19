import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { SimulationTreatment } from '../types/simulacao';

/* eslint-disable react-refresh/only-export-components -- provider e hook compartilham o mesmo contrato. */

const MENSAGEM_INICIAL =
  'Arraste cenários terapêuticos para o Gêmeo Digital e execute uma simulação auditada.';
const MENSAGEM_SAIDA =
  'Deseja realmente sair da simulação? Ao sair, a sessão atual do Gêmeo Digital será encerrada e as alterações ainda não simuladas serão descartadas.';

function ehRotaSimulacao(pathname: string) {
  return /^\/pacientes\/[^/]+\/simulacao\/?$/.test(pathname);
}

type ModalClinico = 'aviso' | 'revisao' | null;

type ValorContextoSessaoSimulacao = {
  pacienteId: string | null;
  simulacaoAtiva: boolean;
  tratamentosAplicados: SimulationTreatment[];
  mensagem: string;
  arrastandoSobreBoneco: boolean;
  recalculando: boolean;
  modalClinico: ModalClinico;
  iniciarSimulacao: (pacienteId: string) => void;
  encerrarSimulacao: () => void;
  confirmarSaidaSimulacao: () => boolean;
  setTratamentosAplicados: React.Dispatch<React.SetStateAction<SimulationTreatment[]>>;
  setMensagem: (mensagem: string) => void;
  setArrastandoSobreBoneco: (valor: boolean) => void;
  setRecalculando: (valor: boolean) => void;
  setModalClinico: React.Dispatch<React.SetStateAction<ModalClinico>>;
};

const SessaoSimulacaoContext = createContext<ValorContextoSessaoSimulacao | null>(null);

function estadoInicialSimulacao() {
  return {
    tratamentosAplicados: [] as SimulationTreatment[],
    mensagem: MENSAGEM_INICIAL,
    arrastandoSobreBoneco: false,
    recalculando: false,
    modalClinico: null as ModalClinico,
  };
}

export function SessaoSimulacaoProvider({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const rotaAnteriorRef = useRef(pathname);
  const [pacienteId, setPacienteId] = useState<string | null>(null);
  const [tratamentosAplicados, setTratamentosAplicados] = useState<SimulationTreatment[]>([]);
  const [mensagem, setMensagem] = useState(MENSAGEM_INICIAL);
  const [arrastandoSobreBoneco, setArrastandoSobreBoneco] = useState(false);
  const [recalculando, setRecalculando] = useState(false);
  const [modalClinico, setModalClinico] = useState<ModalClinico>(null);

  const iniciarSimulacao = useCallback((novoPacienteId: string) => {
    setPacienteId((atual) => {
      if (atual === novoPacienteId) return atual;
      const inicial = estadoInicialSimulacao();
      setTratamentosAplicados(inicial.tratamentosAplicados);
      setMensagem(inicial.mensagem);
      setArrastandoSobreBoneco(inicial.arrastandoSobreBoneco);
      setRecalculando(inicial.recalculando);
      setModalClinico(inicial.modalClinico);
      return novoPacienteId;
    });
  }, []);

  const encerrarSimulacao = useCallback(() => {
    setPacienteId(null);
    const inicial = estadoInicialSimulacao();
    setTratamentosAplicados(inicial.tratamentosAplicados);
    setMensagem(inicial.mensagem);
    setArrastandoSobreBoneco(inicial.arrastandoSobreBoneco);
    setRecalculando(inicial.recalculando);
    setModalClinico(inicial.modalClinico);
  }, []);

  const confirmarSaidaSimulacao = useCallback(() => window.confirm(MENSAGEM_SAIDA), []);

  useEffect(() => {
    const rotaAnterior = rotaAnteriorRef.current;
    const saiuSemConfirmacao = Boolean(
      pacienteId
      && ehRotaSimulacao(rotaAnterior)
      && !ehRotaSimulacao(pathname),
    );

    rotaAnteriorRef.current = pathname;
    if (!saiuSemConfirmacao) return;

    const timer = window.setTimeout(() => {
      if (confirmarSaidaSimulacao()) {
        encerrarSimulacao();
        return;
      }

      navigate(rotaAnterior, { replace: true });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [confirmarSaidaSimulacao, encerrarSimulacao, navigate, pacienteId, pathname]);

  useEffect(() => {
    if (!pacienteId || !ehRotaSimulacao(pathname)) return undefined;

    const impedirSaidaDaJanela = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', impedirSaidaDaJanela);
    return () => window.removeEventListener('beforeunload', impedirSaidaDaJanela);
  }, [pacienteId, pathname]);

  const valor = useMemo(
    () => ({
      pacienteId,
      simulacaoAtiva: pacienteId !== null,
      tratamentosAplicados,
      mensagem,
      arrastandoSobreBoneco,
      recalculando,
      modalClinico,
      iniciarSimulacao,
      encerrarSimulacao,
      confirmarSaidaSimulacao,
      setTratamentosAplicados,
      setMensagem,
      setArrastandoSobreBoneco,
      setRecalculando,
      setModalClinico,
    }),
    [
      pacienteId,
      tratamentosAplicados,
      mensagem,
      arrastandoSobreBoneco,
      recalculando,
      modalClinico,
      iniciarSimulacao,
      encerrarSimulacao,
      confirmarSaidaSimulacao,
    ],
  );

  return <SessaoSimulacaoContext.Provider value={valor}>{children}</SessaoSimulacaoContext.Provider>;
}

export function useSessaoSimulacao() {
  const ctx = useContext(SessaoSimulacaoContext);
  if (!ctx) {
    throw new Error('useSessaoSimulacao deve ser usado dentro de SessaoSimulacaoProvider');
  }
  return ctx;
}


