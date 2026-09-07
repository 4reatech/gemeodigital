# Release 1.4.3 — macOS universal assinado

Esta versão substitui os instaladores macOS separados por arquitetura por um único DMG universal, compatível com Macs Intel e Apple Silicon.

## Distribuição confiável

O pipeline de release agora falha se as credenciais Apple não estiverem presentes. Antes de publicar, ele:

1. assina o aplicativo com um certificado **Developer ID Application**;
2. aplica hardened runtime e os entitlements necessários ao Electron;
3. envia o aplicativo à notarização Apple;
4. anexa o ticket de notarização ao DMG e valida o resultado com o Gatekeeper.

Assim, o release oficial não publica mais um instalador macOS sem assinatura/notarização.

## Segredos obrigatórios no GitHub

Configure estes *Actions secrets* no repositório antes de criar a tag `v1.4.3`:

- `MACOS_CERTIFICATE_P12_BASE64`: certificado Developer ID Application em P12, codificado em Base64;
- `MACOS_CERTIFICATE_PASSWORD`: senha do P12;
- `APPLE_API_KEY_BASE64`: chave `.p8` de App Store Connect, codificada em Base64;
- `APPLE_API_KEY_ID`: Key ID da chave App Store Connect;
- `APPLE_API_ISSUER`: Issuer ID da App Store Connect.

O artefato publicado será `OncoNexo-1.4.3-macOS-universal.dmg`.
