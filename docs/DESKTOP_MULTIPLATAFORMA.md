# Desktop multiplataforma

## Escopo

O OncoNexo usa uma única base Electron para Windows, macOS e Linux. A edição conectada carrega a interface e a API do App Service `https://onconexo-piloto-0f77a3.azurewebsites.net`; o PostgreSQL e a chave da OpenAI permanecem no Azure. Nenhum segredo é incluído nos instaladores.

## Artefatos

- Windows x64: instalador NSIS `.exe`.
- macOS Intel: `.dmg` e `.zip` x64.
- macOS Apple Silicon: `.dmg` e `.zip` arm64.
- Linux x64: `.AppImage` e pacote Debian `.deb`.

Os comandos locais são `npm run desktop:dist:cloud`, `npm run desktop:dist:cloud:mac` e `npm run desktop:dist:cloud:linux`. Cada artefato deve ser compilado no sistema operacional correspondente. O workflow `.github/workflows/desktop-release.yml` executa os builds em runners Windows, macOS e Ubuntu e anexa os arquivos a uma Release quando recebe uma tag `v*`.

## Primeira abertura

No modo remoto, a janela é criada oculta, o aplicativo aguarda o endpoint `/health`, carrega `/login` e só então aparece. A tela `desktop/loading.html` é reservada ao modo local e a falhas de conexão; ela não deve piscar durante a abertura normal da edição conectada.

## Assinatura e confiança do sistema operacional

O pipeline atual consegue gerar binários não assinados para teste. Uma distribuição profissional requer:

- Windows: certificado Authenticode e proteção da chave de assinatura.
- macOS: Apple Developer ID Application, assinatura de código, hardened runtime e notarização pela Apple.
- Linux: assinatura do repositório/pacote caso haja distribuição institucional por APT.

Sem assinatura e notarização, Windows SmartScreen e macOS Gatekeeper podem alertar o usuário. Isso não é falha do código, mas impede tratar o pacote como distribuição institucional concluída.

## Limites atuais

- A edição conectada exige internet para login, prontuários, simulação e IA.
- O App Service, PostgreSQL e OpenAI são pontos externos necessários; uma indisponibilidade deve mostrar a tela de erro compreensível.
- O funcionamento técnico não equivale a validação clínica, aprovação regulatória ou certificação como dispositivo médico.
- Testes finais ainda devem ser executados em hardware macOS Intel, Apple Silicon e nas distribuições Linux adotadas pelo hospital.
