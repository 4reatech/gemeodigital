# Instalacao do OncoNexo no Windows

## Requisitos mínimos reais

- Windows 10 22H2 ou Windows 11, 64 bits.
- Processador x64 com 2 núcleos físicos e 4 threads, a partir de aproximadamente 2 GHz.
- 8 GB de RAM. Com 4 GB o aplicativo pode até abrir, mas OCR, PDFs grandes e simulações podem ficar instáveis; essa configuração não é indicada para avaliação com médicos.
- SSD com 5 GB livres para aplicativo, banco inicial, documentos e backups. Reserve 10 GB ou mais para uso continuado.
- Tela de 1366 x 768 ou superior.
- Conexão estável com a internet e créditos na API da OpenAI para as funções de IA. Nenhum modelo local é baixado e não é necessária GPU dedicada.
- Uma conta individual do Windows. Os dados e as credenciais locais ficam associados a essa conta.

DDR3, DDR4 e DDR5 são compatíveis; a capacidade de memória e o uso de SSD têm impacto muito maior que a geração da RAM. Para documentos volumosos ou vários aplicativos abertos, recomenda-se processador com 4 núcleos, 16 GB de RAM e 10 GB livres.

O instalador nao exige Node.js, PostgreSQL, pgAdmin, Ollama ou terminal. O PostgreSQL 16.15 e o backend sao iniciados e encerrados pelo proprio aplicativo.

## Instalacao

1. Execute `OncoNexo-Setup-1.2.0.exe`.
2. Escolha a pasta de instalacao e conclua o assistente.
3. Abra o OncoNexo pelo menu Iniciar ou pelo atalho da area de trabalho.
4. Na primeira abertura, acompanhe a apresentação curta enquanto o aplicativo prepara o ambiente local.
5. Quando solicitado, informe uma chave nova da API da OpenAI e confirme a ciência sobre o envio online. A chave fica criptografada na conta do Windows e não é solicitada novamente nesse computador.
6. Cadastre uma conta profissional. Os dados demonstrativos não são criados automaticamente.

O Windows SmartScreen pode exibir um aviso enquanto o instalador nao possuir uma assinatura Authenticode emitida por certificado comercial. Confirme a origem do arquivo e seu hash antes de instalar.

## IA online

A IA utiliza `gpt-5-mini-2025-08-07` pela API oficial da OpenAI. O teste de conexão verifica chave e acesso ao modelo sem transmitir exames nem gerar tokens. A disponibilidade de saldo é verificada pelo provedor durante as gerações.

Sem chave, internet ou saldo, o aplicativo abre normalmente. A classificação pode usar regras locais identificadas para revisão; a narrativa usa um texto calculado identificado como fallback. Não há troca automática para outro provedor.

A chave é criptografada com `safeStorage` em `secure/openai.bin` no perfil do usuário. O envio à OpenAI começa somente após ciência explícita na primeira abertura ou habilitação posterior em Configurações. O instalador nunca contém a chave. A reinstalação comum preserva a configuração porque os dados do usuário não são apagados pelo desinstalador. Consulte `IA_OPENAI.md` sobre o conteúdo transmitido e as limitações. Instalações antigas do Ollama não são apagadas.

## Backup e restauracao

Em `Configuracoes`, use `Criar backup` para gerar um arquivo `.oncobackup`. O arquivo contem um dump PostgreSQL criptografado com AES-256-GCM.

Use `Restaurar backup` para substituir os dados atuais. O aplicativo cria primeiro um backup preventivo, reinicia o backend, restaura o banco e reaplica migrations pendentes.

O aplicativo tambem mantem ate 14 backups diarios no perfil local. A chave de backup e protegida pelo Windows DPAPI, portanto o backup e destinado ao mesmo usuario e computador. Para transporte entre maquinas, sera necessario implementar exportacao com senha independente; essa funcao ainda nao existe.

## Dados locais

Use `Abrir pasta de dados` em `Configuracoes` para localizar logs, backups, banco e credenciais protegidas. Nao edite nem remova esses arquivos com o aplicativo aberto.

O banco ativo nao possui criptografia de arquivo propria. Ele e protegido por senha aleatoria, acesso apenas em `127.0.0.1`, isolamento do perfil do Windows e permissoes do sistema operacional. Para uso institucional com dados identificaveis, habilite BitLocker e aplique as politicas de seguranca, retencao, auditoria e acesso do hospital.

## Desinstalacao

A desinstalacao remove o aplicativo, mas preserva os dados locais para evitar perda acidental. Exclua a pasta de dados somente apos criar e testar um backup e conforme a politica institucional de retencao.

## Problemas de inicializacao

O aplicativo mostra qual etapa falhou: banco, migrations, backend ou frontend. Falhas da IA ficam em Configurações e nos metadados do processamento. Os logs tecnicos ficam em `logs/desktop.log`, `logs/backend.log` e `logs/postgres.log` dentro da pasta de dados.

Nunca envie logs com dados clinicos por canais nao autorizados. Embora o logger oculte senhas e tokens conhecidos, uma revisao humana ainda e obrigatoria antes de compartilhar arquivos de diagnostico.
