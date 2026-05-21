import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { CampoInterruptor } from '../../components/CampoInterruptor/CampoInterruptor';
import { Card } from '../../components/Card/Card';
import { Input, Select } from '../../components/Input/Input';
import type { TemaVisual } from '../../contexts/TemaVisualContext';
import { useTemaVisual } from '../../contexts/TemaVisualContext';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import './Configuracoes.css';

const CHAVE_PERFIL = 'gemeo-perfil-configuracoes';

type PreferenciasNotificacao = {
  alertasCriticos: boolean;
  novasConsultas: boolean;
  atualizacaoExames: boolean;
  atualizacaoRelatorios: boolean;
  simulacoesConcluidas: boolean;
};

type PerfilPersistido = {
  nome: string;
  crm: string;
  hospital: string;
  especialidade: string;
  email: string;
  criticidadePadrao: string;
  notificacoes: PreferenciasNotificacao;
};

const perfilPadrao: PerfilPersistido = {
  nome: 'Dr. Caio Mendes',
  crm: 'SP-987654',
  hospital: 'Hospital Sírio-Libanês',
  especialidade: 'Oncologia clínica',
  email: 'dr.caio@hospital.br',
  criticidadePadrao: '72h',
  notificacoes: {
    alertasCriticos: true,
    novasConsultas: true,
    atualizacaoExames: false,
    atualizacaoRelatorios: true,
    simulacoesConcluidas: true,
  },
};

function lerPerfilSalvo(): PerfilPersistido {
  try {
    const bruto = localStorage.getItem(CHAVE_PERFIL);
    if (!bruto) return perfilPadrao;
    const dado = JSON.parse(bruto) as Partial<PerfilPersistido>;
    return {
      ...perfilPadrao,
      ...dado,
      notificacoes: { ...perfilPadrao.notificacoes, ...dado.notificacoes },
    };
  } catch {
    return perfilPadrao;
  }
}

const rotulosTema: Record<TemaVisual, string> = {
  claro: 'Tema claro',
  escuro: 'Tema escuro',
  'alto-contraste': 'Alto contraste',
};

/* Página de configurações do perfil, notificações e acessibilidade visual */
export function Configuracoes() {
  const { tema, setTema } = useTemaVisual();
  const [perfil, setPerfil] = useState<PerfilPersistido>(() => lerPerfilSalvo());
  const [rascunho, setRascunho] = useState<PerfilPersistido>(() => lerPerfilSalvo());
  const [mensagem, setMensagem] = useState<string | null>(null);

  useEffect(() => {
    setPerfil(lerPerfilSalvo());
    setRascunho(lerPerfilSalvo());
  }, []);

  const temaOpcoes = useMemo(() => (['claro', 'escuro', 'alto-contraste'] as const).map((k) => ({ id: k, label: rotulosTema[k] })), []);

  function salvarPerfil() {
    try {
      localStorage.setItem(CHAVE_PERFIL, JSON.stringify(rascunho));
    } catch {
      /* ignorado */
    }
    setPerfil(rascunho);
    setMensagem('Alterações salvas com sucesso.');
    window.setTimeout(() => setMensagem(null), 4200);
  }

  function cancelarAlteracoes() {
    setRascunho(perfil);
    setMensagem(null);
  }

  function atualizarNotificacao<K extends keyof PreferenciasNotificacao>(chave: K, valor: boolean) {
    setRascunho((atual) => ({
      ...atual,
      notificacoes: { ...atual.notificacoes, [chave]: valor },
    }));
  }

  return (
    <MainLayout withSidebar>
      <div className="pagina">
        <header className="pagina__cabecalho">
          <div>
            <p className="pagina__rotulo-superior">Preferências</p>
            <h1 className="pagina__titulo">Configurações</h1>
            <p className="pagina__descricao">
              Parâmetros do perfil profissional, notificações simuladas e aparência da interface para futura integração
              institucional.
            </p>
          </div>
        </header>

        {mensagem ? (
          <div className="feedback-sucesso" role="status">
            {mensagem}
          </div>
        ) : null}

        <Card title="Aparência e acessibilidade">
          <p className="opaco" style={{ marginBottom: 12 }}>
            O tema é aplicado em tempo real em toda a plataforma e permanece após recarregar a página.
          </p>
          <div className="grupo-tema-visual" role="group" aria-label="Seleção de tema visual">
            {temaOpcoes.map((opcao) => (
              <button
                key={opcao.id}
                type="button"
                className={`grupo-tema-visual__opcao ${tema === opcao.id ? 'esta-selecionado' : ''}`.trim()}
                aria-pressed={tema === opcao.id}
                onClick={() => setTema(opcao.id)}
              >
                {opcao.label}
              </button>
            ))}
          </div>
        </Card>

        <Card title="Perfil e notificações">
          <div className="grade-formulario">
            <Input
              label="Nome completo"
              value={rascunho.nome}
              onChange={(event) => setRascunho((a) => ({ ...a, nome: event.target.value }))}
              autoComplete="name"
            />
            <Input
              label="CRM"
              value={rascunho.crm}
              onChange={(event) => setRascunho((a) => ({ ...a, crm: event.target.value }))}
              placeholder="UF-000000"
            />
            <Input
              label="Hospital atual"
              value={rascunho.hospital}
              onChange={(event) => setRascunho((a) => ({ ...a, hospital: event.target.value }))}
            />
            <Input
              label="Especialidade"
              value={rascunho.especialidade}
              onChange={(event) => setRascunho((a) => ({ ...a, especialidade: event.target.value }))}
            />
            <Input
              label="E-mail profissional"
              type="email"
              value={rascunho.email}
              onChange={(event) => setRascunho((a) => ({ ...a, email: event.target.value }))}
              autoComplete="email"
            />
            <Select
              label="Criticidade padrão de alertas"
              value={rascunho.criticidadePadrao}
              onChange={(event) => setRascunho((a) => ({ ...a, criticidadePadrao: event.target.value }))}
            >
              <option value="72h">Ação em até 72 horas</option>
              <option value="24h">Ação em até 24 horas</option>
              <option value="imediata">Ação imediata</option>
            </Select>
          </div>

          <h3 className="configuracoes__subtitulo-cartao">Preferências de notificações</h3>
          <div className="lista-interruptores">
            <CampoInterruptor
              id="notif-alertas-criticos"
              label="Alertas críticos"
              checked={rascunho.notificacoes.alertasCriticos}
              onChange={(valor) => atualizarNotificacao('alertasCriticos', valor)}
              descricao="Eventos de segurança e deterioração clínica prioritários."
            />
            <CampoInterruptor
              id="notif-consultas"
              label="Novas consultas"
              checked={rascunho.notificacoes.novasConsultas}
              onChange={(valor) => atualizarNotificacao('novasConsultas', valor)}
            />
            <CampoInterruptor
              id="notif-exames"
              label="Atualização de exames"
              checked={rascunho.notificacoes.atualizacaoExames}
              onChange={(valor) => atualizarNotificacao('atualizacaoExames', valor)}
            />
            <CampoInterruptor
              id="notif-relatorios"
              label="Atualização de relatórios"
              checked={rascunho.notificacoes.atualizacaoRelatorios}
              onChange={(valor) => atualizarNotificacao('atualizacaoRelatorios', valor)}
            />
            <CampoInterruptor
              id="notif-sim"
              label="Simulações concluídas"
              checked={rascunho.notificacoes.simulacoesConcluidas}
              onChange={(valor) => atualizarNotificacao('simulacoesConcluidas', valor)}
            />
          </div>

          <div className="acoes-formulario">
            <Button type="button" variant="fantasma" onClick={cancelarAlteracoes}>
              Cancelar alterações
            </Button>
            <Button type="button" onClick={salvarPerfil}>
              Salvar alterações
            </Button>
          </div>
        </Card>
      </div>
    </MainLayout>
  );
}
