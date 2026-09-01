# OncoNexo Desktop v1.0.0

Primeira distribuicao instalavel para Windows x64 do Gemeo Digital Oncologico OncoNexo.

## Principais entregas

- Aplicativo desktop instalavel, sem terminal, Node.js, PostgreSQL ou pgAdmin externos.
- PostgreSQL local gerenciado pelo aplicativo, com migrations automaticas.
- Operacao offline-first e modo degradado quando a IA local nao esta disponivel.
- Configuracao guiada da IA local por Ollama, sem envio externo de dados clinicos por padrao.
- Backup local criptografado e restauracao pela tela de configuracoes.
- Simulacao auditavel com versao do motor, seed, checksum, incerteza e proveniencia.
- Relatorios persistidos no banco, vinculados a simulacao e autor autenticado.
- Checklist de revisao medica, limitacoes e campo para assinatura presencial no relatorio.
- Correcoes de normalizacao de creatinina e selecao temporal da imagem tumoral atual.

## Instalacao

Baixe `OncoNexo-Setup-1.0.0.exe`, execute o instalador e use o assistente inicial. O primeiro inicio prepara o banco local automaticamente. A IA e opcional e pode ser configurada depois.

SHA-256: `0120D21113748FD4169A5DF7BA215528EDAB18C67560DEE67FE3684469BEF5AB`.

## Avisos importantes

Esta versao e destinada a avaliacao tecnica e clinica controlada. Ela nao esta clinicamente validada e nao substitui diagnostico, prescricao ou julgamento medico. OCR, simulacoes e narrativas exigem revisao profissional.

O instalador ainda nao possui certificado Authenticode; o Windows pode exibir aviso de editor desconhecido. A validacao para macOS, assinatura digital, notarizacao e distribuicao universal ainda nao fazem parte desta Release.
