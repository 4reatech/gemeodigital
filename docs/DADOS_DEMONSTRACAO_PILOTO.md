# Dados de demonstração do piloto

## Contas

O ambiente piloto possui sete contas controladas, de `medico1@gemeodigital.local` a `medico7@gemeodigital.local`. Cada conta tem um único paciente sintético de câncer de mama preparado para testar cadastro, documentos, biblioteca terapêutica, criação do Gêmeo Digital, simulação e relatório.

As credenciais não ficam no repositório. A senha deve ser fornecida por variável de ambiente ao executar os scripts administrativos.

## Composição do caso

Cada paciente possui:

- seis documentos clínicos sintéticos revisados, com dados suficientes para exercitar o gate e os cálculos;
- duas imagens reais de ressonância magnética de mama, públicas e desidentificadas, correspondentes a duas visitas do mesmo caso de pesquisa;
- exames estruturados e snapshots sintéticos usados pelo motor matemático.

## Imagens públicas

As imagens foram derivadas da coleção `QIN Breast DCE-MRI`, publicada pelo The Cancer Imaging Archive sob licença CC BY 3.0. A coleção, o DOI, as visitas, os identificadores DICOM e os hashes dos arquivos estão em `backend/scripts/fixtures/public-imaging/manifest.json`.

Esses anexos possuem `public_research_image: true` e `contributes_to_patient_model: false`. Portanto:

- ficam visíveis para testar a galeria e a rastreabilidade;
- não contam como biomarcadores, medidas tumorais, qualidade de dados ou pré-requisitos;
- não são apresentados como exames pertencentes ao paciente sintético;
- não substituem revisão radiológica nem validação clínica.

## Provisionamento controlado

`backend/scripts/provision-pilot-test-accounts.js` cria ou atualiza as sete contas e seus casos sintéticos. `backend/scripts/attach-public-imaging-samples.js` anexa as imagens públicas de forma idempotente e valida que o endpoint do Gêmeo Digital responde para cada paciente.

Os dois scripts exigem frases explícitas de confirmação e senha via variáveis de ambiente. Nenhum segredo, token ou URL de banco é escrito nos fixtures.

## Uso responsável

O cenário é destinado a demonstração técnica e avaliação de usabilidade. Ele não deve ser usado para diagnóstico, prescrição, decisão terapêutica ou validação clínica. Qualquer apresentação a médicos deve identificar claramente os dados sintéticos e a origem pública das imagens.
