# Arquitetura desktop e offline

## Decisao de empacotamento

Foi escolhido Electron porque o projeto ja usa React no frontend e Node.js no backend. O processo principal do Electron inicia o backend existente como processo Node isolado, sem reescrever regras clinicas, APIs ou o motor matematico. Tauri reduziria o tamanho do shell, mas exigiria um sidecar Node ou migracao parcial para Rust, aumentando o risco de divergencia nesta fase.

O instalador NSIS e gerado pelo `electron-builder`. O usuario final nao precisa instalar ambientes de desenvolvimento.

## Componentes locais

```text
Electron
  -> janela React compilada
  -> gerenciador de servicos locais
      -> PostgreSQL portatil 16.15
      -> migrations Knex
      -> backend Express
      -> API OpenAI via HTTPS, quando habilitada
```

O frontend e servido pelo proprio backend em uma porta dinamica de loopback. PostgreSQL e backend nao escutam em interfaces externas.

## Inicializacao

1. Carrega ou cria segredos aleatorios protegidos por Windows DPAPI.
2. Inicializa o cluster PostgreSQL dentro do perfil do usuario.
3. Escolhe uma porta livre em `127.0.0.1`.
4. Cria o banco e aplica migrations de forma idempotente.
5. Lê a chave protegida e a preferência de envio para a OpenAI, sem baixar runtimes de IA.
6. Inicia o backend com segredos, banco e CORS definidos em memoria.
7. Abre o frontend depois que o endpoint de saúde local responde. A indisponibilidade de IA não bloqueia o login.

No encerramento, o aplicativo fecha apenas os processos que iniciou. O banco recebe parada rapida e controlada.

## Persistencia e seguranca

- Senhas do banco, segredos JWT e chave de backup sao aleatorios.
- Segredos sao cifrados pelo Electron `safeStorage`, que usa DPAPI no Windows.
- PostgreSQL exige SCRAM-SHA-256 para conexoes TCP.
- Banco e APIs usam somente loopback.
- Backups sao cifrados com AES-256-GCM.
- Logs removem URLs com credenciais, bearer tokens e campos de senha conhecidos.
- Dados demonstrativos e SSO de demonstracao ficam desabilitados no desktop.
- A OpenAI permanece desabilitada até configuração explícita; a chave fica em arquivo separado protegido por `safeStorage`.

O banco ativo permanece em arquivos PostgreSQL comuns. A protecao de disco depende do perfil do Windows e, em ambiente clinico, de criptografia integral como BitLocker. Nao ha ainda cofre institucional de chaves, trilha imutavel externa ou integracao com identidade hospitalar.

## Banco local e futuro banco online

`desktop.config.json` registra o provedor atual como `postgres-portable` e reserva `postgres-remote` como provedor futuro. As regras de negocio acessam o banco por Knex e `DATABASE_URL`, permitindo trocar a conexao sem alterar o motor clinico.

Isso nao significa que sincronizacao esteja implementada. Uma versao online exige, antes de qualquer envio:

- servidor institucional e contrato de operador/controlador LGPD;
- autenticacao forte, RBAC e vinculo institucional;
- criptografia em transito e gestao de chaves;
- versionamento de registros e estrategia de conflitos;
- fila offline idempotente e trilha de auditoria;
- consentimento/base legal, retencao e exclusao;
- testes de recuperacao e observabilidade.

Sem esses itens, alternar uma URL de banco nao e uma solucao segura de sincronizacao.

## IA online e modo degradado

O backend centraliza as três chamadas de IA em `modules/ai/service.js` e `services/openaiClient.js`, usando a Responses API. O modelo padrão tem snapshot fixo para rastreabilidade. OCR, extração determinística, ODE, Monte Carlo e aprendizado numérico continuam locais. Detalhes em `IA_OPENAI.md`.

Quando a IA falha, a aplicação mantém acesso ao banco, simulações e relatórios salvos. Os fallbacks são identificados como locais. Não há envio em segundo plano para outro provedor. O modo online envia texto de exames e dados de simulação para a OpenAI; `store:false` não equivale a retenção zero pelo provedor.

## Atualizacoes de esquema

As migrations rodam antes do backend. O backup diario e preservado e a restauracao reaplica migrations pendentes. Mudancas destrutivas futuras devem incluir migration reversivel, teste com copia realista anonimizada e plano formal de rollback.

## Reprodutibilidade clinica

Cada simulacao auditada persiste seed, fingerprint de entrada, versao do motor, parametros amostrados, checksum, distribuicoes de incerteza e resultado canonico. O relatorio e a interface usam esse resultado persistido, sem recalculo no frontend.
