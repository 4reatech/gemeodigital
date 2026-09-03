# Instalacao do OncoNexo no Windows

## Requisitos

- Windows 10 ou 11, 64 bits.
- Aproximadamente 1 GB livre para o aplicativo e o banco inicial.
- Aproximadamente 6 GB adicionais para a IA local obrigatória.
- Uma conta individual do Windows. Os dados e as credenciais locais ficam associados a essa conta.

O instalador nao exige Node.js, PostgreSQL, pgAdmin, Ollama ou terminal. O PostgreSQL 16.15 e o backend sao iniciados e encerrados pelo proprio aplicativo.

## Instalacao

1. Execute `OncoNexo-Setup-1.0.2.exe`.
2. Escolha a pasta de instalacao e conclua o assistente.
3. Abra o OncoNexo pelo menu Iniciar ou pelo atalho da area de trabalho.
4. Na primeira abertura, aguarde a criacao do banco, as migrations e o download automatico da IA local.
5. Cadastre uma conta profissional. Os dados demonstrativos nao sao criados automaticamente.

O Windows SmartScreen pode exibir um aviso enquanto o instalador nao possuir uma assinatura Authenticode emitida por certificado comercial. Confirme a origem do arquivo e seu hash antes de instalar.

## IA local obrigatoria

O OncoNexo nao abre a tela de login ate que o runtime Ollama e o modelo `mistral:latest` estejam prontos. Na primeira abertura ele verifica o armazenamento padrao do Ollama no perfil do Windows. Se o modelo ja estiver instalado, ele e reaproveitado imediatamente; se nao estiver, o download automatico mostra o andamento real. Internet e necessaria apenas quando o runtime ou o modelo ainda nao existem.

Se a configuracao for interrompida, a tela de preparacao explica a falha e permite tentar novamente. Em `Configuracoes`, `Reparar IA local` reinstala ou completa o modelo quando necessario.

O runtime e o modelo ficam no perfil local do usuario. O aplicativo desktop define explicitamente que nenhum provedor externo de IA deve ser usado.

## Backup e restauracao

Em `Configuracoes`, use `Criar backup` para gerar um arquivo `.oncobackup`. O arquivo contem um dump PostgreSQL criptografado com AES-256-GCM.

Use `Restaurar backup` para substituir os dados atuais. O aplicativo cria primeiro um backup preventivo, reinicia o backend, restaura o banco e reaplica migrations pendentes.

O aplicativo tambem mantem ate 14 backups diarios no perfil local. A chave de backup e protegida pelo Windows DPAPI, portanto o backup e destinado ao mesmo usuario e computador. Para transporte entre maquinas, sera necessario implementar exportacao com senha independente; essa funcao ainda nao existe.

## Dados locais

Use `Abrir pasta de dados` em `Configuracoes` para localizar logs, backups, banco e runtime de IA. Nao edite nem remova esses arquivos com o aplicativo aberto.

O banco ativo nao possui criptografia de arquivo propria. Ele e protegido por senha aleatoria, acesso apenas em `127.0.0.1`, isolamento do perfil do Windows e permissoes do sistema operacional. Para uso institucional com dados identificaveis, habilite BitLocker e aplique as politicas de seguranca, retencao, auditoria e acesso do hospital.

## Desinstalacao

A desinstalacao remove o aplicativo, mas preserva os dados locais para evitar perda acidental. Exclua a pasta de dados somente apos criar e testar um backup e conforme a politica institucional de retencao.

## Problemas de inicializacao

O aplicativo mostra qual etapa falhou: banco, migrations, IA obrigatoria, backend ou frontend. Os logs tecnicos ficam em `logs/desktop.log`, `logs/backend.log` e `logs/postgres.log` dentro da pasta de dados.

Nunca envie logs com dados clinicos por canais nao autorizados. Embora o logger oculte senhas e tokens conhecidos, uma revisao humana ainda e obrigatoria antes de compartilhar arquivos de diagnostico.
