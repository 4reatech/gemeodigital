# Implantação do OncoNexo no Azure

## Arquitetura do piloto

- Azure App Service hospeda o frontend compilado e a API Express no mesmo domínio HTTPS.
- Azure Database for PostgreSQL Flexible Server persiste os dados no schema `gemeo_app`.
- A chave da OpenAI e a conexão PostgreSQL existem somente como segredos/configurações do serviço.
- O backend executa migrations versionadas antes de começar a aceitar requisições.
- O instalador online usa o App Service como origem única da interface e da API, sem distribuir a chave da OpenAI.
- O modo desktop local permanece preservado em `desktop/desktop.local.config.json` para cenários offline administrados.

## Configuração obrigatória

O ambiente online usa `NODE_ENV=production`, `DEPLOYMENT_MODE=cloud`, `HOST=0.0.0.0`, `DATABASE_SSL=verify-full`,
`RUN_MIGRATIONS_ON_START=true`, `TRUST_PROXY=true` e `AI_REQUIRED=true`.

`REGISTRATION_INVITE_CODE` deve conter um código aleatório de ao menos 16 caracteres. Ele impede que
terceiros criem contas e consumam os créditos de IA apenas por descobrirem a URL pública do piloto.

Os valores `DATABASE_URL`, `JWT_SECRET`, `JWT_REFRESH_SECRET` e `OPENAI_API_KEY` são segredos.
Eles não podem ser enviados ao Git, incluídos no instalador, registrados em logs ou expostos ao frontend.

## Banco e dados clínicos

A criação da infraestrutura não transfere automaticamente o banco local. A migração de dados existentes
é uma operação separada, autorizada e auditada, porque pode incluir dados pessoais e clínicos. O script
o modo administrativo `--export-cloud-migration` do aplicativo em desenvolvimento gera um dump sem expor a senha local e um manifesto com hash e
contagens não identificáveis para conferência antes e depois da restauração.
O PostgreSQL gerenciado exige TLS e mantém criptografia em repouso e backups administrados pelo Azure.

## Publicação

Execute `scripts/prepare-azure-package.ps1` para produzir `onconexo-azure.zip`. O pacote contém somente
o frontend compilado e o código do backend, sem arquivos locais ou segredos. A compilação remota do App
Service instala as dependências de produção. O comando de inicialização é `node server.js`, e
`FRONTEND_DIST_PATH` deve apontar para `/home/site/wwwroot/dist`.

O instalador conectado é gerado por `npm run desktop:dist:cloud`. Ele contém o shell Electron e a tela
inicial, mas não contém PostgreSQL, Node, Ollama, banco clínico nem chave de API. O endereço HTTPS do
ambiente fica em `desktop/desktop.config.json`; segredos continuam no Key Vault.

## Continuidade e operação

- O aplicativo conectado exige internet. Uma indisponibilidade do Azure deve ser apresentada como erro de conexão, sem corromper dados.
- Backups e restaurações do banco online são procedimentos administrativos; não são executados silenciosamente pelo cliente.
- Antes de qualquer piloto com dados identificáveis, é necessário acordo institucional, definição de controlador/operador, política de retenção e teste de restauração.
- A versão `Azure for Students` é ambiente de piloto e demonstração, sem garantias de produção hospitalar.

## Limitações do piloto

- Azure for Students é adequado para desenvolvimento, demonstração e avaliação, não representa SLA hospitalar.
- A governança LGPD, o acordo institucional, os perfis de acesso e a política de retenção precisam ser
  aprovados antes de utilizar dados identificáveis de pacientes reais.
- Antes de uso clínico, rotacione qualquer chave que tenha sido compartilhada em conversa ou outro canal.
