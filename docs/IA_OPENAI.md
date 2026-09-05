# Integração da IA online

## Configuração

- Desktop: na primeira abertura, informe a chave e confirme a ciência sobre o envio online. O processo principal a protege com Electron safeStorage/DPAPI, em `secure/openai.bin`. O backend recebe a chave apenas em memória pelo ambiente do processo. Depois, a configuração pode ser alterada em Configurações → IA online · OpenAI. Salvar reinicia somente o backend, preservando banco e sessão.
- Web/desenvolvimento: `OPENAI_API_KEY`, `OPENAI_MODEL=gpt-5-mini-2025-08-07`, `OPENAI_TIMEOUT_MS=60000` e `ALLOW_EXTERNAL_AI=true` no ambiente do servidor ou em `backend/.env.openai.local`. Reinicie o backend. O arquivo é ignorado pelo Git e excluído do instalador.
- Não colocar chaves em variáveis `VITE_*`, código, Git, screenshots, conversas ou logs. Não distribuir uma chave compartilhada embutida no executável. A credencial é informada uma vez por conta do Windows e sobrevive a uma reinstalação comum. Uma implantação para vários médicos com uma chave institucional exige backend central controlado, autenticação, limites por usuário, auditoria e rotação de segredo.
- O modelo padrão é o GPT-5 mini com snapshot fixo. Alterá-lo requer verificar compatibilidade com Responses, raciocínio e Structured Outputs.

## Fluxo e compatibilidade

1. OCR por Tesseract e extração de texto continuam locais.
2. O classificador envia até 9.000 caracteres do texto extraído, tipo MIME, extensão, informação DICOM e análise local preliminar. O nome de arquivo não é enviado nesse prompt, mas o texto pode conter identificação do paciente. Não se trata de anonimização.
3. A OpenAI devolve JSON com schema estrito. O catálogo e os guardrails de exames suportados continuam sendo aplicados. O médico confirma os valores antes de entrarem no modelo.
4. A narrativa usa até 12.000 caracteres do payload calculado já existente. Pode incluir dados de origem dos exames. O resultado da IA não altera ODE, EKF, Monte Carlo ou a classificação matemática.
5. A explicação de aprendizado recebe tipo tumoral, linha, índices e resultado do treinamento; o nome do paciente foi removido desse prompt. O treinamento numérico continua local. Uma explicação antiga é limpa se uma nova geração falhar, para não parecer atual.

O transporte usa `POST https://api.openai.com/v1/responses`, `store:false`, raciocínio `low`, limite explícito de saída e timeout. Não há reenvio automático de chamadas pagas. Respostas incompletas, recusas, JSON inválido e saída vazia são descartados. Não há redirecionamento para outro host, provedor ou Ollama.

## Status e rastreabilidade

- `GET /api/ai/status`: autenticação exigida; retorna estado, modelo, chave configurada (booleano), habilitação e consumo da última chamada, nunca a chave.
- `POST /api/ai/test`: autenticação e limite de frequência; consulta acesso ao modelo. Não gera tokens nem garante saldo para geração.
- Documentos recebem `structured_data.ai_processing` com provedor, snapshot, identificador da resposta, data e consumo. Resultados existentes continuam compatíveis.
- A narrativa persistida inclui os mesmos metadados ou `ai_status=unavailable` e erro legível. O perfil de aprendizado mantém `ai_model`. Logs contêm identificador da resposta e tokens, sem texto clínico de entrada/saída.
- O status representa a última chamada/verificação, não monitoramento contínuo. Os valores de uso são tokens informados pela API, não uma previsão de fatura. Acompanhe o total no painel do provedor.

## Falhas e dados

Chave ausente/inválida, conexão, timeout, cota esgotada, limite de requisições e acesso ao modelo recebem mensagens específicas. Nenhuma falha de IA impede abrir o banco local. O classificador retorna heurística identificada e a narrativa retorna fallback local; isso não constitui interpretação pela OpenAI.

O envio externo precisa estar explicitamente habilitado. `store:false` desabilita o armazenamento da resposta para recuperação pela API; não promete retenção zero para monitoramento de abuso. O texto clínico não é automaticamente anonimizado. O responsável pelo piloto deve definir dados autorizados e condições contratuais antes de usar registros identificáveis.

O runtime Ollama antigo ficou fora da inicialização; arquivos já instalados não são apagados. Sem internet, continuam banco, cálculos e resultados locais, mas a análise online não funciona.

## Verificação

Os testes de transporte usam respostas sintéticas controladas para cobrir erros, JSON, limites, ausência de chave e metadados. Os testes de fluxos preservam guardrails e modo local. Isso não comprova qualidade clínica do novo modelo. Uma geração real exige chave e saldo, seguida de comparação com documentos sintéticos revisados e avaliação médica.

## Referências oficiais

- [GPT-5 mini](https://developers.openai.com/api/docs/models/gpt-5-mini)
- [Responses e texto](https://developers.openai.com/api/docs/guides/text)
- [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
- [Controles de dados](https://developers.openai.com/api/docs/guides/your-data)
