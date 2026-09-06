import { useEffect, useMemo, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { CampoInterruptor } from '../../components/CampoInterruptor/CampoInterruptor';
import { Card } from '../../components/Card/Card';
import { Input, Select } from '../../components/Input/Input';
import type { TemaVisual } from '../../contexts/TemaVisualContext';
import { useTemaVisual } from '../../contexts/TemaVisualContext';
import { MainLayout } from '../../layouts/MainLayout/MainLayout';
import { getUsuarioSessao } from '../../utils/session';
import './Configuracoes.css';
import { ConfiguracaoIA } from './ConfiguracaoIA';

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

function perfilPadrao(): PerfilPersistido {
  const usuario = getUsuarioSessao();
  return {
    nome: usuario?.name || '',
    crm: usuario?.crm || '',
    hospital: usuario?.institution || '',
    especialidade: usuario?.specialty || '',
    email: usuario?.email || '',
    criticidadePadrao: '72h',
    notificacoes: {
      alertasCriticos: true,
      novasConsultas: true,
      atualizacaoExames: false,
      atualizacaoRelatorios: true,
      simulacoesConcluidas: true,
    },
  };
}

function chavePerfilUsuario() {
  return `${CHAVE_PERFIL}:${getUsuarioSessao()?.id || 'anonimo'}`;
}

function lerPerfilSalvo(): PerfilPersistido {
  const padrao = perfilPadrao();
  try {
    const bruto = localStorage.getItem(chavePerfilUsuario());
    if (!bruto) return padrao;
    const dado = JSON.parse(bruto) as Partial<PerfilPersistido>;
    return {
      ...padrao,
      ...dado,
      notificacoes: { ...padrao.notificacoes, ...dado.notificacoes },
    };
  } catch {
    return padrao;
  }
}

const rotulosTema: Record<TemaVisual, string> = {
  claro: 'Tema claro',
  escuro: 'Tema escuro',
  'alto-contraste': 'Alto contraste',
};

export function Configuracoes() {
  const { tema, setTema } = useTemaVisual();
  const [perfil, setPerfil] = useState<PerfilPersistido>(() => lerPerfilSalvo());
  const [rascunho, setRascunho] = useState<PerfilPersistido>(() => lerPerfilSalvo());
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [desktopStatus, setDesktopStatus] = useState<OncoNexoDesktopStatus | null>(null);
  const [operacaoDesktop, setOperacaoDesktop] = useState('');

  const temaOpcoes = useMemo(() => (['claro', 'escuro', 'alto-contraste'] as const).map((k) => ({ id: k, label: rotulosTema[k] })), []);

  useEffect(() => {
    const desktop = window.onconexoDesktop;
    if (!desktop) return undefined;
    desktop.getStatus().then(setDesktopStatus).catch(() => {});
    return desktop.onStatus(setDesktopStatus);
  }, []);

  async function executarOperacaoDesktop(tipo: 'backup' | 'restore' | 'folder') {
    const desktop = window.onconexoDesktop;
    if (!desktop) return;
    setOperacaoDesktop(tipo);
    setMensagem(null);
    try {
      if (tipo === 'backup') {
        const result = await desktop.createBackup();
        if (!result.canceled) setMensagem('Backup criptografado criado com sucesso.');
      } else if (tipo === 'restore') {
        const result = await desktop.restoreBackup();
        if (!result.canceled) setMensagem('Backup restaurado e banco local verificado.');
      } else {
        await desktop.openDataFolder();
      }
      setDesktopStatus(await desktop.getStatus());
    } catch (error) {
      setMensagem(error instanceof Error ? error.message : 'Não foi possível concluir a operação local.');
    } finally {
      setOperacaoDesktop('');
    }
  }

  function salvarPerfil() {
    localStorage.setItem(chavePerfilUsuario(), JSON.stringify(rascunho));
    const usuario = getUsuarioSessao();
    if (usuario) {
      localStorage.setItem('gemeo_user', JSON.stringify({
        ...usuario,
        name: rascunho.nome,
        crm: rascunho.crm,
        specialty: rascunho.especialidade,
        institution: rascunho.hospital,
        email: rascunho.email,
      }));
    }
    setPerfil(rascunho);
    setMensagem('Alteracoes salvas com sucesso.');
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
            <p className="pagina__rotulo-superior">Preferencias</p>
            <h1 className="pagina__titulo">Configurações</h1>
            <p className="pagina__descricao">
              Dados do profissional logado, notificacoes e aparencia da interface.
            </p>
          </div>
        </header>

        {mensagem ? <div className="feedback-sucesso" role="status">{mensagem}</div> : null}

        {desktopStatus ? (
          <Card title={desktopStatus.remote ? 'Aplicativo conectado e proteção de dados' : 'Aplicativo local e proteção de dados'}>
            <div className="configuracoes__desktop-status">
              <div><span>Dados clínicos</span><strong>{desktopStatus.database === 'ready' ? 'Disponíveis' : 'Verificar conexão'}</strong></div>
              <div><span>IA assistiva</span><strong>{desktopStatus.aiEnabled ? 'OpenAI habilitada' : 'Desativada'}</strong></div>
              <div><span>Ambiente</span><strong>{desktopStatus.remote ? 'Azure protegido' : 'Este computador'}</strong></div>
              <div><span>Modelo</span><strong>{desktopStatus.model || 'Não configurado'}</strong></div>
            </div>
            <p className="opaco configuracoes__desktop-nota">
              {desktopStatus.remote
                ? 'Prontuários, simulações e relatórios são mantidos no ambiente online do projeto. Backups e restaurações são administrados no Azure para preservar integridade e rastreabilidade.'
                : 'Prontuários e resultados salvos continuam acessíveis sem internet. Backups criados aqui são criptografados e restauráveis pelo mesmo usuário do Windows.'}
            </p>
            {!desktopStatus.remote ? (
              <div className="acoes-formulario configuracoes__desktop-acoes">
                <Button type="button" variant="fantasma" disabled={Boolean(operacaoDesktop)} onClick={() => executarOperacaoDesktop('folder')}>Abrir pasta de dados</Button>
                <Button type="button" variant="fantasma" disabled={Boolean(operacaoDesktop)} onClick={() => executarOperacaoDesktop('restore')}>Restaurar backup</Button>
                <Button type="button" variant="fantasma" disabled={Boolean(operacaoDesktop)} onClick={() => executarOperacaoDesktop('backup')}>Criar backup</Button>
              </div>
            ) : null}
          </Card>
        ) : null}

        <ConfiguracaoIA />

        <Card title="Aparencia e acessibilidade">
          <p className="opaco" style={{ marginBottom: 12 }}>
            O tema e aplicado em tempo real em toda a plataforma e permanece após recarregar a página.
          </p>
          <div className="grupo-tema-visual" role="group" aria-label="Selecao de tema visual">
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

        <Card title="Perfil e notificacoes">
          <div className="grade-formulario">
            <Input label="Nome completo" value={rascunho.nome} onChange={(event) => setRascunho((a) => ({ ...a, nome: event.target.value }))} autoComplete="name" />
            <Input label="CRM" value={rascunho.crm} onChange={(event) => setRascunho((a) => ({ ...a, crm: event.target.value.toUpperCase().slice(0, 20) }))} maxLength={20} placeholder="CRM-PE 123456" />
            <Input label="Hospital atual" value={rascunho.hospital} onChange={(event) => setRascunho((a) => ({ ...a, hospital: event.target.value }))} />
            <Input label="Especialidade" value={rascunho.especialidade} onChange={(event) => setRascunho((a) => ({ ...a, especialidade: event.target.value }))} />
            <Input label="E-mail profissional" type="email" value={rascunho.email} onChange={(event) => setRascunho((a) => ({ ...a, email: event.target.value }))} autoComplete="email" />
            <Select label="Criticidade padrão de alertas" value={rascunho.criticidadePadrao} onChange={(event) => setRascunho((a) => ({ ...a, criticidadePadrao: event.target.value }))}>
              <option value="72h">Ação em até 72 horas</option>
              <option value="24h">Ação em até 24 horas</option>
              <option value="imediata">Ação imediata</option>
            </Select>
          </div>

          <h3 className="configuracoes__subtitulo-cartao">Preferencias de notificacoes</h3>
          <div className="lista-interruptores">
            <CampoInterruptor id="notif-alertas-criticos" label="Alertas criticos" checked={rascunho.notificacoes.alertasCriticos} onChange={(valor) => atualizarNotificacao('alertasCriticos', valor)} />
            <CampoInterruptor id="notif-consultas" label="Novas consultas" checked={rascunho.notificacoes.novasConsultas} onChange={(valor) => atualizarNotificacao('novasConsultas', valor)} />
            <CampoInterruptor id="notif-exames" label="Atualização de exames" checked={rascunho.notificacoes.atualizacaoExames} onChange={(valor) => atualizarNotificacao('atualizacaoExames', valor)} />
            <CampoInterruptor id="notif-relatorios" label="Atualização de relatórios" checked={rascunho.notificacoes.atualizacaoRelatorios} onChange={(valor) => atualizarNotificacao('atualizacaoRelatorios', valor)} />
            <CampoInterruptor id="notif-sim" label="Simulacoes concluidas" checked={rascunho.notificacoes.simulacoesConcluidas} onChange={(valor) => atualizarNotificacao('simulacoesConcluidas', valor)} />
          </div>

          <div className="acoes-formulario">
            <Button type="button" variant="fantasma" onClick={cancelarAlteracoes}>Cancelar alteracoes</Button>
            <Button type="button" onClick={salvarPerfil}>Salvar alteracoes</Button>
          </div>
        </Card>
      </div>
    </MainLayout>
  );
}
