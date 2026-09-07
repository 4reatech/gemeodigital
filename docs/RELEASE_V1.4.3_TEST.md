# OncoNexo 1.4.3-test.4 — pré-release completa

Esta pré-release reúne os artefatos necessários para teste controlado:

- instalador Windows x64 (`.exe`);
- DMG universal para macOS Intel e Apple Silicon;
- arquivo `SHA256SUMS.txt` para verificação de integridade.

O DMG de teste não possui assinatura Apple nem notarização. O Gatekeeper exibirá um aviso ao abrir. Para teste controlado, localize o aplicativo no Finder, clique com o botão direito e escolha **Abrir**; confirme novamente em **Abrir**.

Não distribuir esta pré-release como versão institucional, clínica ou de produção. A release oficial depende de uma conta Apple Developer, certificado Developer ID Application e credenciais de notarização configuradas como secrets do GitHub.

Para liberar uma tag oficial sem `-test.`, o repositório deve possuir estes Actions secrets:

- `MACOS_CERTIFICATE_P12_BASE64`: certificado Developer ID Application exportado em P12 e codificado em Base64;
- `MACOS_CERTIFICATE_PASSWORD`: senha do arquivo P12;
- `APPLE_API_KEY_BASE64`: conteúdo da chave App Store Connect `.p8` codificado em Base64;
- `APPLE_API_KEY_ID`: identificador da chave App Store Connect;
- `APPLE_API_ISSUER`: issuer ID da conta App Store Connect.

Sem qualquer um deles, o workflow bloqueia a release oficial antes da publicação. Isso impede que um instalador macOS sem validação da Apple seja apresentado como versão estável.

Esta versão também inclui a correção do gate de simulação: exames presentes com mais de 60 dias reduzem a confiança e exigem confirmação clínica, mas não são confundidos com exames ausentes.
