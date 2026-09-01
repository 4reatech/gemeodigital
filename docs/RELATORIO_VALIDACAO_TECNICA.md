# Relatorio de validacao tecnica

Data da rodada: 31/08/2026

## Escopo

Esta rodada verificou compilacao, lint, testes do motor, inicializacao offline, banco local, migrations, autenticacao, criacao/leitura de paciente sintetico, simulacao, auditoria, persistencia de relatorio, backup/restauracao e operacao sem IA. Nao avaliou eficacia clinica, acuracia prognostica ou seguranca terapeutica em pacientes reais.

## Resultado automatizado

- ESLint: aprovado, sem erros.
- TypeScript e build Vite: aprovados.
- Backend Jest: 14 suites aprovadas, 54 testes aprovados.
- 2 suites e 7 testes de integracao permanecem marcados como `skipped` no conjunto padrao.
- Autoteste desktop com PostgreSQL gerenciado: aprovado.
- Migrations `001` a `019`: aplicadas.
- Conta e paciente: criados apenas com dados sinteticos.
- Simulacao: concluida com auditoria `passed`, versao e checksum persistidos.
- Relatorio: persistido e relido no banco local.
- Backup: criado com criptografia autenticada.
- Restauracao: removeu alteracao posterior e preservou registros anteriores.
- Gate de IA: a versao desktop bloqueia a abertura normal quando Ollama ou o modelo obrigatorio nao estao disponiveis. O autoteste usa bypass exclusivo para dados sinteticos e nao representa o fluxo de uso.
- Transferencia externa de dados no desktop: desabilitada por configuracao.
- Normalizacao numerica clinica: creatinina `0.9 mg/dL` preservada sem conversao incorreta para `9`.
- Imagem tumoral seriada: o volume atual passou a usar o exame clinicamente mais recente, e nao a ordem de upload.
- Evidencias do modelo: apenas valores revisados/confirmados alimentaram o autoteste de simulacao.
- Executavel empacotado: autoteste aprovado fora da arvore de codigo-fonte.
- Instalacao limpa e silenciosa em pasta isolada: aprovada, seguida de novo autoteste completo.
- Instalador `OncoNexo-Setup-1.0.0.exe`: SHA-256 `5433252A5429032FB845C12B4493BDF0DC8F78F6583E33F7A243F954D6B286AF`.
- Instalador `OncoNexo-Setup-1.0.1.exe`: SHA-256 `7AA3AB1D4E8350D1EC43888B5A21BB1CC9468DDCD207B86787653801CF75FED9`.

## Correcoes realizadas

- Remocao de segredos JWT inseguros em producao e criacao de segredos aleatorios protegidos por DPAPI.
- SSO demonstrativo e seed de dados demonstrativos desabilitados por padrao.
- Troca de dependencia nativa de senha por `bcryptjs`, evitando compilador no computador do usuario.
- Health check passou a distinguir disponibilidade do processo e prontidao do banco.
- Encerramento controlado de cron, API, pool Knex, IA gerenciada e PostgreSQL.
- Relatorios deixaram de depender apenas de `localStorage` e passaram a ter persistencia, autoria autenticada e timestamps do backend.
- Relatorio de simulacao vinculado a simulacao auditada, versao, checksum e snapshot de auditoria.
- Checklist de revisao medica e espaco de assinatura adicionados ao PDF.
- PostgreSQL externo substituido, no desktop, por runtime portatil gerenciado pelo aplicativo.
- Backup e restauracao adicionados; a dependencia de `pgcrypto` foi movida para `public` para permitir restauracao atomica do schema clinico.
- IA local passou a ser obrigatoria na primeira abertura: o runtime Ollama e o modelo sao baixados e verificados antes da tela de login.
- Erros de lint relativos a estado obsoleto, dependencias de hooks e navegacao foram corrigidos.

## Itens ainda nao validados

- Acuracia das equacoes, priors, PPI, toxicidade e beneficio em coorte clinica independente.
- Sensibilidade/especificidade do OCR e classificadores para diversidade real de laudos.
- Conformidade regulatoria formal, analise de risco ISO 14971 e ciclo IEC 62304 auditado.
- Teste de penetracao, modelagem de ameacas e revisao LGPD por encarregado/juridico.
- Integracao com identidade, prontuario e politicas de hospitais.
- Assinatura digital do PDF e do instalador.
- Recuperacao de backup em outro computador/usuario; a chave atual e vinculada ao DPAPI local.
- Desempenho e estabilidade com bases grandes e uso concorrente prolongado.
- Avaliacao de acessibilidade e usabilidade por amostra representativa de oncologistas.
- Validacao visual completa de todos os PDFs e impressoras suportadas.
- Download completo do runtime Ollama e do modelo em uma maquina limpa; nao foi executado nesta rodada para evitar transferencia de varios GB durante o teste automatizado.
- Assinatura e notarizacao para macOS; esta versao foi empacotada e validada apenas em Windows x64.

## Riscos residuais

- O banco ativo depende da protecao do perfil do Windows e de criptografia de disco institucional.
- Um modelo local grande aumenta tempo de download, consumo de disco e memoria.
- OCR e IA podem produzir erros; revisao humana continua obrigatoria.
- Parte da biblioteca cientifica contem heuristicas `LEVEL_D`.
- Sem certificado Authenticode, o Windows pode alertar sobre editor desconhecido.

## Conclusao tecnica

O fluxo offline essencial esta funcional para avaliacao controlada com casos sinteticos. Isso nao autoriza uso clinico. A proxima etapa correta e a avaliacao medica estruturada descrita em `VALIDACAO_MEDICA_RESPONSAVEL.md`, seguida por protocolo formal de validacao e seguranca.
