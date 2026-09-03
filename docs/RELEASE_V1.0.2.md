# OncoNexo Desktop v1.0.2

## Correcao principal

Esta versao corrige a preparacao obrigatoria da IA local que podia permanecer em `0%` mesmo quando o Ollama e o modelo `mistral:latest` ja estavam instalados no Windows.

- O aplicativo consulta primeiro o armazenamento padrao do Ollama do usuario.
- Um modelo existente e reutilizado, sem uma segunda transferencia de varios GB.
- Quando o download for realmente necessario, a tela mostra o estado recebido pela API do Ollama e a porcentagem transferida.
- Falhas de download passam a apresentar a mensagem retornada pelo Ollama, em vez de permanecerem indefinidamente na tela de preparacao.
- A IA permanece obrigatoria: a tela clinica e liberada somente depois de o modelo responder localmente.

## Material de validacao medica

Inclui o `GUIA_VALIDACAO_MEDICA_ONCONEXO.pdf`, preparado para revisao presencial. O material descreve o modelo, os calculos expostos, rastreabilidade, incertezas, limitacoes e uma checklist de validacao humana. Ele nao declara validacao clinica do sistema.

## Validacao tecnica

- `npm run lint`
- `npm run desktop:self-test`
- teste manual local: modelo `mistral:latest` reconhecido, API de saude com IA obrigatoria e geracao local pelo Ollama
- instalador Windows `OncoNexo-Setup-1.0.2.exe` gerado com sucesso
- SHA-256 do instalador: `FC014264013EDD6ACFBD473E06BFA8F6ED3D32B1741C54A484DF553B2A87FAED`

## Limitacoes conhecidas

- O OncoNexo e uma ferramenta de apoio a decisao e pesquisa; nao prescreve, nao diagnostica e nao substitui avaliacao medica.
- Validacao clinica prospectiva, governanca institucional, certificacao regulatoria e mapeamento formal de todos os calculos para evidencia externa continuam necessarios antes de uso assistencial.
