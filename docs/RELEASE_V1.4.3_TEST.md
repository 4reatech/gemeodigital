# OncoNexo 1.4.3-test.5 - pré-release completa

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

## Alterações desta pré-release

- encerra corretamente a sessão do Gêmeo Digital ao sair da simulação e solicita confirmação antes da navegação;
- exibe um estado de carregamento enquanto a biblioteca terapêutica é preparada;
- evita sobreposição de textos extensos, biomarcadores e conteúdo OCR no visualizador de exames;
- padroniza tamanho e centralização das iniciais dos pacientes no dashboard;
- estrutura o histórico de tratamentos anteriores e seu motivo de troca no cadastro;
- restringe operações destrutivas na conta pública usada para validação médica;
- melhora a legibilidade da tela de simulação e a justificativa de tratamentos bloqueados;
- atualiza o dossiê técnico-clínico e os materiais de avaliação por médicos.

O OncoNexo permanece um protótipo experimental de apoio à análise. Esta pré-release não representa validação clínica, prescrição, diagnóstico ou autorização para uso assistencial.
