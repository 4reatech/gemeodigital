# OncoNexo

Plataforma academica/prototipo de apoio a decisão clínica oncológica baseada em Digital Twin. O projeto combina frontend React, backend Express, PostgreSQL, OCR/extração de exames, IA local via Ollama e um motor matematico com EDOs, Monte Carlo, Extended Kalman Filter, pseudoprogressao imunologica e camada cientifica auditavel.

> O OncoNexo não e dispositivo médico validado. Nenhuma saida deve substituir julgamento médico, diretrizes locais, bula, prontuario completo, revisão radiologica ou decisão da equipe assistencial.

## Estado atual

- Frontend React + TypeScript + Vite.
- Backend Node/Express com Knex/PostgreSQL.
- IA local obrigatoria via Ollama, instalada automaticamente na primeira abertura do desktop.
- OCR e classificação de documentos/exames.
- Digital Twin com estado `T(t)`, `M(t)`, `I(t)` e volume observado `V(t)=T(t)+M(t)`.
- Monte Carlo com envelope percentilico.
- Extended Kalman Filter para assimilacao de exames.
- PPI, indice de pseudoprogressao.
- Biblioteca terapeutica filtrada por perfil tumoral e biomarcadores.
- Scientific Evidence Registry com formulas versionadas.
- Biomarker Engine para normalizacao, qualidade e inconsistencias.
- Patient Parameter Generator com provenance por parâmetro.
- Confidence Engine decomposto.
- Sensitivity Analysis pos-Monte Carlo.
- Metadata de prontidão regulatoria para pesquisa translacional.

## Digital Twin v3.0 - RFC-003

O motor atual preserva compatibilidade com os campos antigos, mas internamente separa:

```txt
T(t) = tumor viavel
M(t) = massa inflamatoria/imune local
I(t) = atividade imune
V(t) = T(t) + M(t)
```

Equacoes principais:

```txt
dT/dt = r*T*(1 - T/K) - delta*I*T
dM/dt = betaInflammation*I*T/(inflammationEta + T) - gammaInflammation*M
dI/dt = sigma + rho*I*T/(eta + T) - mu*I - alpha*T*I
        + inflammationImmuneFeedback*M/(inflammationEta + M)
V(t) = T(t) + M(t)
```

O Monte Carlo ainda publica `c_p*` como volume observado para não quebrar telas antigas, mas tambem salva `tumor_p*`, `inflam_p*` e `observed_p*`.

## Camada cientifica

A RFC-002 introduz os seguintes modulos em `backend/src/modules/science`:

- `evidenceRegistry.js`: formulas, versoes, evidência, fonte, validação e revisão.
- `biomarkerEngine.js`: normalizacao de biomarcadores, qualidade, missing values e inconsistencias.
- `parameterGenerator.js`: valor, confidence, origem, metodo, documento-fonte, versao e formula por parâmetro.
- `tumorStrategies.js`: Strategy por tipo tumoral, incluindo melanoma, NSCLC, renal, urotelial e HNSCC.
- `confidenceEngine.js`: DataQuality, ClinicalConfidence, MathematicalConfidence, SimulationConfidence, ModelCompleteness e OverallConfidence.
- `explainability.js`: contribuicoes explicaveis para PPI e confiança.
- `sensitivity.js`: análise local de sensibilidade por perturbacao deterministica.
- `parameterOptimizer.js`: arquitetura preparada para MLE, Bayesian Optimization, Particle Filter, MCMC e Variational Bayes; hoje opera com priors.
- `regulatoryMetadata.js`: metadados LGPD, SaMD, ISO 14971, IEC 62304 e versoes do algoritmo.

## Backend

Rotas principais de simulação:

```txt
GET  /api/patients/:id/simulation/digital-twin
GET  /api/patients/:id/simulation/treatments
GET  /api/patients/:id/simulation/latest
POST /api/patients/:id/simulation/run
POST /api/patients/:id/simulation/:simulationId/reproduce
GET  /api/patients/:id/simulation/history
```

`POST /simulation/run` aceita:

```json
{
  "n": 1000,
  "horizonDays": 168,
  "stepHours": 12,
  "treatment_codes": ["pembro_nsclc_high_pdl1"]
}
```

Cada simulação salva em `parameters_used`:

- parâmetros clínicos e provenance;
- formulas cientificas usadas;
- confidence breakdown;
- sensitivity analysis;
- uncertainty propagation;
- PPI e explicabilidade;
- metadados regulatorios;
- narrativa da IA local.

A RFC-003 acrescenta seed determinística, fingerprint canônico de entrada, amostras paramétricas persistidas, resumo de resultado único para frontend/PDF, intervalos IC95%, P10/P50/P90 e auditoria automática bloqueante. Uma chamada idêntica reutiliza exatamente o mesmo registro auditado.

## Banco de dados

Migrations recentes relevantes:

- `015_pseudoprogression_module.js`: adiciona estado e colunas de pseudoprogressao.
- `016_scientific_readiness_metadata.js`: adiciona JSONB para scientific evidence, provenance, confidence, sensitivity, uncertainty e regulatory metadata.
- `017_simulation_consistency_rfc003.js`: adiciona seed, fingerprint, versão do motor, parâmetros sorteados, resumo canônico, auditoria, autorização de relatório e checksum.
- `018_custom_treatment_protocols.js`: adiciona protocolos personalizados por paciente/profissional e trilha de auditoria.

## Como rodar

### Aplicativo Windows offline

O projeto inclui um shell Electron e um instalador NSIS. A versao instalada inicia PostgreSQL portatil, migrations, IA local, backend e frontend sem terminal. A primeira abertura verifica primeiro o modelo configurado no armazenamento padrao do Ollama do usuario; somente se ele nao existir o runtime e o modelo sao baixados automaticamente. A tela de login so e liberada depois da verificacao da IA.

```bash
npm run desktop:dist
```

O instalador e gerado em `release/OncoNexo-Setup-1.0.2.exe`.

Consulte:

- `docs/INSTALACAO_WINDOWS.md`
- `docs/ARQUITETURA_DESKTOP_OFFLINE.md`
- `docs/VALIDACAO_MEDICA_RESPONSAVEL.md`
- `docs/RELATORIO_VALIDACAO_TECNICA.md`
- `docs/GUIA_VALIDACAO_MEDICA_ONCONEXO.pdf`

### Ambiente de desenvolvimento

Instale dependencias do frontend:

```bash
npm install
```

Instale dependencias do backend:

```bash
cd backend
npm install
```

Configure `.env` do backend com PostgreSQL e Ollama conforme seu ambiente local.

Migre o banco:

```bash
cd backend
npm run migrate
```

Rode backend:

```bash
cd backend
npm run dev
```

Rode frontend:

```bash
npm run dev
```

Frontend padrão:

```txt
http://127.0.0.1:5173
```

## Testes

Frontend/build:

```bash
npm run build
```

Backend unitario:

```bash
cd backend
npm run test:unit
```

## Documentacao tecnica detalhada

Veja tambem:

- `GERACAO_ATUAL_GEMEO_DIGITAL.md`
- `docs/AMADURECIMENTO_BIBLIOTECA_TERAPEUTICA.md`

Esse documento detalha arquitetura, endpoints, formulas, fluxo do Digital Twin, pseudoprogressao, camada cientifica e limitacoes clínicas.

A documentação da biblioteca terapêutica separa registro regulatório, diretriz, elegibilidade clínica e validação matemática; também descreve o fluxo seguro de protocolos personalizados.

## Limitacoes

- O projeto e prototipo academico.
- Varias formulas ainda sao heuristicas `LEVEL_D`.
- A camada cientifica registra evidência e limitações, mas não valida clinicamente o modelo.
- OCR e extração textual podem errar.
- A interpretação de pseudoprogressao precisa de contexto clínico, iRECIST, sintomas e exames seriados.
- A sensibilidade atual e local/deterministica, não Sobol global.
- O ParameterOptimizer esta preparado para metodos futuros, mas hoje só aplica priors.
