import { useEffect, useState } from 'react';
import { Button } from '../../components/Button/Button';
import { Card } from '../../components/Card/Card';
import { Input } from '../../components/Input/Input';
import { getAiStatus, type AiStatus } from '../../utils/api';

export function ConfiguracaoIA() {
  const [status, setStatus] = useState<AiStatus | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [managedByServer, setManagedByServer] = useState(false);
  const desktop = window.onconexoDesktop;

  useEffect(() => {
    let active = true;
    getAiStatus().then((result) => {
      if (!active) return;
      setStatus(result);
      setEnabled(result.enabled);
    }).catch(() => { if (active) setMessage('Não foi possível consultar a configuração da IA.'); });
    desktop?.getStatus().then((desktopStatus) => {
      if (active) setManagedByServer(desktopStatus.remote === true);
    }).catch(() => {});
    return () => { active = false; };
  }, [desktop]);

  async function execute(save: boolean) {
    setBusy(true);
    setMessage('');
    try {
      if (save && desktop) {
        await desktop.saveAi({ apiKey, enabled });
        setApiKey('');
      }
      const result = await getAiStatus(!save);
      setStatus(result);
      setEnabled(result.enabled);
      setMessage(save ? 'Configuração salva. Teste a conexão para verificar a chave e o acesso ao modelo.' : result.message);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Não foi possível configurar a OpenAI.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title="IA online · OpenAI">
      <div className="configuracoes__desktop-status">
        <div><span>Modelo</span><strong>{status?.model || 'Carregando...'}</strong></div>
        <div><span>Chave</span><strong>{status?.configured ? 'Configurada' : 'Não configurada'}</strong></div>
        <div><span>Envio online</span><strong>{status?.enabled ? 'Habilitado' : 'Desativado'}</strong></div>
        <div><span>Conexão</span><strong>{status?.state === 'ready' ? 'Verificada' : 'Não verificada'}</strong></div>
      </div>
      <p className="opaco configuracoes__desktop-nota">
        A OpenAI recebe somente o conteúdo necessário às análises assistidas. A simulação matemática continua sendo executada pelo motor científico do OncoNexo, e a chave nunca é enviada ao aplicativo do usuário.
      </p>
      {desktop && !managedByServer ? (
        <form className="configuracoes__ai-form" onSubmit={(event) => { event.preventDefault(); void execute(true); }}>
          <Input label={status?.configured ? 'Substituir chave da API (opcional)' : 'Chave da API da OpenAI'} type="password" autoComplete="off" spellCheck={false} value={apiKey} onChange={(event) => setApiKey(event.target.value)} placeholder="sk-..." disabled={busy} />
          <label className="configuracoes__ai-consent">
            <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} disabled={busy} />
            Habilitar o envio de dados para a OpenAI neste computador
          </label>
          <p className="opaco">A chave é protegida pela conta do sistema operacional. Ela não será exibida novamente. Salvar reinicia o serviço local; conclua operações em andamento antes de alterar.</p>
          <div className="acoes-formulario">
            <Button type="button" variant="fantasma" disabled={busy || !status?.configured || !status?.enabled} onClick={() => void execute(false)}>Testar conexão</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Aguarde...' : 'Salvar configuração da IA'}</Button>
          </div>
        </form>
      ) : (
        <>
          <p className="opaco configuracoes__desktop-nota">A chave, os limites de uso e a autorização de envio são protegidos e administrados no servidor.</p>
          <Button type="button" variant="fantasma" disabled={busy || !status?.configured || !status?.enabled} onClick={() => void execute(false)}>{busy ? 'Verificando...' : 'Testar conexão'}</Button>
        </>
      )}
      <p role="status" aria-live="polite">{message || status?.message}</p>
      {status?.lastUsage ? <p className="opaco">Última geração: {status.lastUsage.input_tokens} tokens de entrada e {status.lastUsage.output_tokens} de saída.</p> : null}
    </Card>
  );
}
