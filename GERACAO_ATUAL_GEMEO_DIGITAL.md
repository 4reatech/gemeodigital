# Geracao atual do Gemeo Digital Oncológico / Onconexo

Gerado em: 22/06/2026  
Repositorio local analisado: `C:\Users\lucas\OneDrive\Documentos\Projetos\gemeodigital`  
Branch esperada: `main`  
Commit local no momento da análise: versao atualizada de `luscasmbs/gemeodigital` até `9cd3718`

> Documento tecnico-clínico da implementacao atual. O sistema e um prototipo academico de apoio a decisão, não um dispositivo médico validado. Nenhum resultado deve ser usado como prescricao, diagnóstico definitivo ou substituto de avaliação oncológica, prontuario completo, bula, protocolo institucional ou revisão por equipe assistencial.

## 1. Visao geral

A geracao atual do Gemeo Digital, agora nomeado visualmente como **Onconexo**, combina:

- Cadastro clínico do paciente.
- Documentos enviados e processados.
- Exames estruturados.
- Snapshots de biomarcadores.
- Alertas ativos.
- Biblioteca terapeutica filtrada por câncer, subtipo e biomarcadores.
- Motor matematico com EDO, RK4, Monte Carlo, biomarcadores, PK/PD, Bliss, toxicidade cumulativa, Z-score adaptativo e aprendizado online por paciente.
- Narrativa clínica gerada por IA local via Ollama, com fallback deterministico local.
- Tela de ensaio in silico com tratamentos arrastaveis, execucao/salvamento da simulação e relatório exportavel.

O backend e a fonte real da geracao atual do gemeo. O frontend consome a API e monta a experiencia visual, mas a trajetoria salva, os parâmetros usados, a biblioteca terapeutica filtrada e a narrativa principal sao produzidos pelo backend.

## 2. Arquivos centrais

### Backend

| Arquivo | Função |
|---|---|
| `backend/src/modules/simulation/digitalTwin.js` | Construcao do gemeo digital do paciente, extração de evidências, parâmetros, metricas, confiança, visual model e projeção terapeutica. |
| `backend/src/modules/simulation/treatmentLibrary.js` | Biblioteca de protocolos/tratamentos e regras de elegibilidade por câncer, subtipo, biomarcadores e exclusoes. |
| `backend/src/modules/simulation/service.js` | Servicos de consulta, execucao, persistencia e histórico das simulacoes. |
| `backend/src/modules/simulation/aiNarrative.js` | Narrativa clínica com IA local Ollama e fallback local. |
| `backend/src/modules/simulation/routes.js` | Rotas HTTP de simulação. |
| `backend/src/modules/simulation/controller.js` | Controllers das rotas. |
| `backend/src/engine/odes.js` | Sistema de EDO tumor-imune. |
| `backend/src/engine/rk4.js` | Integrador Runge-Kutta de quarta ordem. |
| `backend/src/engine/montecarlo.js` | Monte Carlo e envelope percentilico. |
| `backend/src/engine/biomarkers.js` | NLR, Delta NLR, IAMT, SIRI e normalizacao. |
| `backend/src/engine/pkpd.js` | Curva PK simples, efeito Hill e normalizacao de efeito. |
| `backend/src/engine/bliss.js` | Sinergia/antagonismo/aditividade por Bliss. |
| `backend/src/engine/toxicity.js` | Score de toxicidade cumulativa. |
| `backend/src/engine/alerts.js` | Z-score, confluencia, probabilidade de falência 72h e nível geral de alerta. |
| `backend/src/engine/patientLearning.js` | Aprendizado online por paciente. |
| `backend/src/modules/learning/service.js` | Persistencia e explicacao por IA do aprendizado por paciente. |
| `backend/src/jobs/simulationJob.js` | Propagacao sintetica periodica a cada 6 horas. |
| `backend/src/modules/exams/pipeline.js` | Processamento de exames, EKF, biomarcadores, alertas, ML e refresh de simulação. |

### Frontend

| Arquivo | Função |
|---|---|
| `src/pages/EnsaioInSilico/EnsaioInSilico.tsx` | Tela principal de simulação, carregamento do gemeo, selecao de tratamentos, execucao e relatório. |
| `src/components/VirtualPatient/VirtualPatient.tsx` | Representacao visual do paciente/órgãos e zona de arrastar tratamentos. |
| `src/components/SimulationToolbox/SimulationToolbox.tsx` | Biblioteca visual de tratamentos disponíveis. |
| `src/components/SimulationActions/SimulationActions.tsx` | Ações: executar/salvar, gerar relatório, exportar PDF. |
| `src/components/SimulationResults/SimulationResults.tsx` | Painel de resultados, toxicidade, benefício, curva e relatório modal. |
| `src/components/RelatorioPDFTemplate/RelatorioPDFTemplate.tsx` | Template oculto/exportavel do relatório PDF. |
| `src/utils/api.ts` | Cliente HTTP para gemeo digital, tratamentos e execucao de simulação. |
| `src/types/simulação.ts` | Tipos de tratamento, risco, perfil tumoral e resumo de simulação. |
| `src/types/relatório.ts` | Estrutura do relatório exportavel. |
| `src/utils/simulationGate.ts` | Gate pre-simulação no frontend. |

## 3. Endpoints da geracao atual

Prefixo esperado: `/api`.

| Metodo | Rota | Saida principal |
|---|---|---|
| `GET` | `/patients/:id/simulation/digital-twin` | Gemeo digital completo, incluindo perfil, parâmetros, metricas, confiança, visual model, alertas e última simulação. |
| `GET` | `/patients/:id/simulation/treatments` | Tratamentos elegiveis para o perfil atual do paciente. |
| `GET` | `/patients/:id/simulation/latest` | Última trajetoria salva em `simulation_trajectories`. |
| `POST` | `/patients/:id/simulation/run` | Executa Monte Carlo, gera narrativa, persiste a trajetoria e retorna a linha salva. |
| `GET` | `/patients/:id/simulation/history` | Histórico de simulacoes do paciente. |

### Payload aceito em `POST /simulation/run`

```json
{
  "n": 1000,
  "horizonDays": 168,
  "stepHours": 12,
  "treatment_codes": ["pembro_nsclc_high_pdl1"]
}
```

Tambem aceita `treatmentCodes`. O schema limita:

- `n`: inteiro positivo, máximo `5000`.
- `horizonDays`: inteiro positivo, máximo `365`.
- `stepHours`: inteiro positivo, máximo `24`.
- `treatment_codes`/`treatmentCodes`: até `12` codigos.

No frontend atual, a execucao padrão usa:

- `n = 1000`
- `horizonDays = 168`
- `stepHours = 12`

## 4. Fontes de dados usadas para construir o gemeo

A função central e `buildDigitalTwinForPatient(doctorId, patientId, options)`.

Ela consulta em paralelo:

1. `patients`
   - `id`
   - `doctor_id`
   - `name`
   - `birth_date`
   - `sex`
   - `tumor_type`
   - `treatment_line`
   - `ecog`
   - `demographics`

2. `patient_documents`
   - Filtra documentos do paciente e médico.
   - Inclui status `processed`, `processing` e `pending`.
   - Ordena por `uploaded_at desc`.
   - Usa:
     - `file_name`
     - `document_type`
     - `processing_status`
     - `review_status`
     - `extracted_text`
     - `structured_data`
     - `extracted_biomarkers`
     - `critical_findings`
     - `clinical_summary`
     - `processed_at`
     - `uploaded_at`

3. `exams`
   - Join com `exam_types`.
   - Usa:
     - `values`
     - `collected_at`
     - `exam_type_code`
     - `exam_type_name`
     - `is_processed`

4. `biomarker_snapshots`
   - Ultimos 20 snapshots.
   - Usa:
     - `nlr`
     - `delta_nlr`
     - `iamt`
     - `siri`
     - `p_failure_72h`
     - `overall_alert_level`
     - `z_scores`
     - `calculated_at`

5. `alerts`
   - Alertas ativos não resolvidos.
   - Ordenados por `created_at desc`.

## 5. Pipeline logico da construcao

Fluxo interno de `buildDigitalTwinForPatient`:

1. Buscar paciente.
2. Buscar documentos, exames, snapshots e alertas.
3. Construir evidências normalizadas com `buildEvidence`.
4. Concatenar texto das evidências para inferencia de perfil.
5. Construir perfil clínico com `buildClinicalProfile`.
6. Ler `demographics`.
7. Calcular parâmetros biologicos com `buildParameters`.
8. Calcular metricas atuais com `buildMetrics`.
9. Resolver tratamentos selecionados por codigo com `findTreatmentsByCodes`.
10. Calcular projeção terapeutica com `calculateTreatmentProjection`.
11. Montar parâmetros do modelo EDO com `buildModelParameters`.
12. Calcular confiança com `buildConfidence`.
13. Construir modelo visual com `buildVisualModel`.
14. Retornar o objeto completo do gemeo.

## 6. Objeto retornado por `/digital-twin`

Estrutura geral:

```ts
{
  patient,
  clinicalProfile,
  parameters,
  metrics,
  confidence,
  visualModel,
  model,
  evidenceSummary,
  activeAlerts,
  treatmentProjection,
  latestSimulation,
  generated_at
}
```

### `patient`

Inclui:

- `id`
- `name`
- `tumor_type`
- `treatment_line`
- `ecog`
- `sex`
- `age`

### `clinicalProfile`

Inclui:

- `cancerGroup`
- `subtype`
- `label`
- `markers`

Marcadores atualmente inferidos:

| Marcador interno | Aliases/chaves observadas |
|---|---|
| `ki67` | `ki67`, `ki_67` |
| `pd_l1` | `pd_l1`, `pdl1` |
| `egfr` | `egfr` |
| `alk` | `alk` |
| `ros1` | `ros1` |
| `kras` | `kras` |
| `nras` | `nras` |
| `kras_g12c` | `kras_g12c`, ou `kras` contendo `G12C` |
| `braf` | `braf` |
| `braf_v600` | `braf_v600`, ou `braf` contendo `V600` |
| `met` | `met` |
| `ret` | `ret` |
| `ntrk` | `ntrk` |
| `her2` | `her2` |
| `msi` | `msi`, `dmmr` |
| `brca` | `brca` |
| `er_pr` | `er_pr` |
| `bilirubin` | `bilirubin`, `bilirrubina` |
| `ras` | derivado de `kras` + `nras` |

Status possiveis inferidos por texto:

- `wild_type`
- `negative`
- `positive`
- `identified`
- `mutated` especificamente no marcador composto `ras`.
- `unknown` quando ausente.

Regras especiais:

- `PD-L1` numérico >= 1 vira `positive`.
- `KRAS G12C` com texto `g12c` vira `positive`, exceto se status for negativo.
- `BRAF V600` com texto `v600` vira `positive`, exceto se status for negativo.
- `MSI-H` ou `dMMR` vira `positive`.
- `RAS` fica `mutated` se KRAS ou NRAS tiver status positivo/mutado.
- `RAS` fica `wild_type` se KRAS e/ou NRAS disponíveis forem negativos/wild-type.

## 7. Extração e normalizacao de evidências

`buildEvidence(documents, exams)` cria linhas de evidência a partir de:

1. Biomarcadores extraidos de documentos (`extracted_biomarkers`).
2. Dados estruturados de documentos (`structured_data`), com flatten recursivo.
3. Texto extraido ou resumo clínico (`extracted_text`/`clinical_summary`) por regex.
4. Valores estruturados de exames (`exams.values`).

Cada evidência tem:

- `name`
- `key`
- `value`
- `valueText`
- `numeric`
- `unit`
- `status`
- `date`
- `source`

### Regex textuais usadas atualmente

| Evidência | Regex/critério |
|---|---|
| Ki-67 | `ki[-\s]?67` seguido de número e `%` |
| PD-L1 | `pd[-\s]?l1` seguido de número e `%` |
| LDH | `ldh` seguido de número |
| Linfocitos | `linfocitos` seguido de número |
| Neutrofilos | `neutrofilos` seguido de número |
| Creatinina | `creatinina` seguido de número |
| Albumina | `albumina` seguido de número |
| ALT/TGP | `alt` ou `tgp` seguido de número |
| AST/TGO | `ast` ou `tgo` seguido de número |
| Bilirrubina | `bilirrubina` seguido de número |
| Dimensoes tumorais | padrão `d1 x d2 x d3` em `cm` ou `mm` |

### Canonicalizacao de chaves

Exemplos:

- Linfocitos -> `lymphocytes`
- Neutrofilos -> `neutrophils`
- Leucocitos -> `leukocytes`
- Plaquetas -> `platelets`
- Monocitos -> `monocytes`
- Creatinina -> `creatinine`
- Albumina -> `albumin`
- ALT/TGP -> `alt`
- AST/TGO -> `ast`
- Bilirrubina -> `bilirubin`
- LDH -> `ldh`
- ctDNA -> `ctdna`
- Volume -> `tumor_volume`
- Diametro/dimensao -> `tumor_dimensions`

## 8. Perfil tumoral

O perfil tumoral vem de `inferCancerGroup(patient)` e `inferCancerSubtype(patient, evidenceText)`.

Grupos aceitos no tipo frontend:

- `cpnpc`
- `pulmao`
- `mama`
- `melanoma`
- `renal`
- `colorretal`
- `gastrico`
- `pancreas`
- `prostata`
- `outro`
- `todos`

Subtipos usados no backend incluem, entre outros:

- `cpnpc_adenocarcinoma`
- `cpnpc_escamoso`
- `cpnpc`
- `cppc`
- `triplo_negativo`
- `luminal`
- `celulas_claras`
- `adenocarcinoma`
- `colorretal`

O label final e montado por `profileLabel(cancerGroup, subtype)`.

## 9. Parâmetros biologicos calculados

`buildParameters` gera um dicionario de parâmetros. Cada parâmetro segue:

```ts
{
  label: string,
  value: number | string | null,
  unit: string,
  source: string | object | null,
  estimated: boolean,
  note: string
}
```

### Parâmetros retornados

| Parâmetro | Descricao | Fonte/calculo |
|---|---|---|
| `r` | taxa de crescimento tumoral por dia | Ki-67, duas imagens seriadas ou mediana populacional |
| `K` | capacidade de suporte tumoral | por perfil tumoral |
| `V0` | volume tumoral inicial | volume explicito, dimensoes tumorais ou fallback |
| `E0` | estado imune inicial | linfocitos absolutos |
| `delta` | eficiencia de kill imune | PD-L1, NLR e linha de tratamento |
| `alpha` | supressao imune tumoral | subtipo molecular e Ki-67 |
| `sigma` | entrada basal imune | valor-base `0.08` |
| `eta` | reserva medular | leucocitos/neutrofilos |
| `mu` | morte natural imune | ECOG |
| `rho` | parâmetro imune interno | valor-base `0.08` |
| `LDH_baseline` | baseline de LDH | média dos ultimos LDH ou último LDH |
| `beta` | peso metabolico do IAMT | tipo tumoral |
| `BSA` | superficie corporal | DuBois |
| `CrCl` | clearance de creatinina | Cockcroft-Gault simplificado |
| `albumin` | albumina | evidência mais recente |
| `ALT` | ALT/TGP | evidência mais recente |
| `AST` | AST/TGO | evidência mais recente |
| `bilirubin` | bilirrubina | evidência mais recente ou marcador |
| `NLR` | razao neutrofilo/linfocito | hemograma |
| `SIRI` | score integrado imune | NLR, PD-L1, linfocitos, ctDNA |
| `IAMT` | indice metabolico tumoral | LDH, referência LDH, taxa LDH, beta |
| `platelets` | plaquetas | evidência mais recente |
| `monocytes` | monocitos | evidência mais recente |
| `snapshots` | histórico dos snapshots | ultimos `biomarker_snapshots` |

## 10. Formulas e regras numericas

### BSA - DuBois

```txt
BSA = 0,007184 x peso(kg)^0,425 x altura(cm)^0,725
```

Usada como fator de dose quando o agente tem formula baseada em superficie corporal.

### CrCl - Cockcroft-Gault simplificado

```txt
CrCl = ((140 - idade) x peso) / (72 x creatinina) x 0,85 se sexo feminino
```

Usado para ajuste renal e alertas/toxicidade.

### NLR

```txt
NLR = neutrofilos / linfocitos
```

Regras de alerta em `nlrAlertLevel`:

- Nível 3: `Delta NLR > 60` ou `NLR > 5`.
- Nível 2: `Delta NLR >= 35`.
- Nível 1: `Delta NLR >= 15`.
- Nível 0: abaixo disso.

### Delta NLR

```txt
Delta NLR (%) = ((NLR atual - NLR baseline) / NLR baseline) x 100
```

### LDH rate

```txt
LDH_rate = (LDH atual - LDH anterior) / delta_dias
```

### IAMT

```txt
LDH_norm = LDH / LDH_ref
IAMT = LDH_norm x (1 + beta x |LDH_rate| / LDH_ref)
```

`beta` varia por tumor:

| Grupo | beta |
|---|---:|
| colorretal | 0.22 |
| melanoma | 0.20 |
| pulmao | 0.18 |
| cppc | 0.24 |
| mama | 0.12 |
| gastrico | 0.17 |
| pancreas | 0.19 |
| renal | 0.14 |
| prostata | 0.10 |
| outro | 0.15 |

### SIRI

```txt
SIRI = w1 x NLR_norm + w2 x (1 - PD-L1_norm) + w3 x linfocitos_norm - w4 x ctDNA_norm
```

Pesos por câncer:

| Grupo | w1 | w2 | w3 | w4 |
|---|---:|---:|---:|---:|
| pulmao | 0.30 | 0.25 | 0.25 | 0.20 |
| melanoma | 0.25 | 0.30 | 0.25 | 0.20 |
| renal | 0.28 | 0.22 | 0.30 | 0.20 |
| default | 0.30 | 0.25 | 0.25 | 0.20 |

Normalizacoes:

- `NLR`: min `0.5`, max `8`.
- `PD-L1`: min `0`, max `100`.
- `linfocitos`: min `400`, max `3500`.
- `ctDNA`: min `0`, max `500`.

Quando ctDNA esta ausente, entra como `0`, mas o SIRI fica marcado como incompleto/parcial.

### Z-score adaptativo

```txt
Z = (valor_atual - media_historica) / desvio_padrao_historico
```

Se `stdDev <= 0`, o Z-score retorna `0`.

Alertas por Z:

- Nível 3: `|Z| >= 3.5`.
- Nível 1: `|Z| >= 2.5`.
- Nível 0: abaixo disso.

### Confluencia

```txt
score = soma(peso_i quando |Z_i| >= threshold_i)
```

No pipeline de exames:

- Pesos: `nlr 0.25`, `iamt 0.30`, `siri 0.25`, `ldhRate 0.20`.
- Threshold default por variavel: `1.5`.
- Nível de confluencia: `2` quando score `>= 0.5`.

### Probabilidade de falência em 72h

Calculada por `probabilityFailure72h` em trajetorias:

- Conta trajetorias que, em algum ponto até 72h, cruzam o limiar crítico.
- Divide pelo número total de trajetorias.

Nível geral de alerta:

- Nível 3 se `pFailure72h >= 0.35`, `nlrLevel >= 3` ou `zLevel >= 3`.
- Nível 2 se confluencia `>= 2`.
- Nível 1 se NLR ou Z-score tem nível `>= 1`.
- Nível 0 caso contrario.

## 11. Taxa de crescimento `r`

Ordem de escolha:

1. Se existem duas imagens/volumes seriados, calcula `r_real`.
2. Se existe Ki-67, calcula `r_ki67`.
3. Se ambos existem:
   - Se divergencia relativa `> 40%`, usa Ki-67 por segurança e marca nota de revisão da imagem.
   - Se compativeis, usa imagem seriada.
4. Se `r_real > 0.2/dia`, considera acima do limite fisiológico de triagem e usa fallback populacional.
5. Se só existe `r_real`, usa `r_real`.
6. Se só existe `r_ki67`, usa `r_ki67`.
7. Se nenhum existe, usa mediana populacional por tipo/subtipo.

### Ki-67 para `r`

| Ki-67 | r |
|---|---:|
| `< 15%` | `0.012/dia` |
| `15-30%` | `0.025/dia` |
| `30-60%` | `0.048/dia` |
| `> 60%` | `0.082/dia` |

### Imagem seriada para `r`

```txt
r = ln(V2 / V1) / dias
```

### Medianas populacionais `R_MEDIAN`

| Subtipo/grupo | r mediano |
|---|---:|
| `cppc` | 0.078 |
| `triplo_negativo` | 0.062 |
| `melanoma_braf` | 0.055 |
| `gastrico_difuso` | 0.051 |
| `cpnpc_adenocarcinoma` | 0.038 |
| `cpnpc_escamoso` | 0.041 |
| `colorretal` | 0.035 |
| `pancreas_adenocarcinoma` | 0.044 |
| `mama_luminal_a` | 0.018 |
| `renal_celulas_claras` | 0.022 |
| `prostata_gleason_6_7` | 0.008 |
| `prostata_gleason_8_10` | 0.031 |
| default | 0.025 |

## 12. Volume tumoral inicial `V0`

Fontes:

1. Evidência explicita de volume (`tumor_volume`).
2. Dimensoes tumorais (`tumor_dimensions`).
3. Fallback `100 cm3` quando não há imagem quantificavel.

Volume por dimensoes:

```txt
V = (pi / 6) x d1 x d2 x d3
```

Regras:

- Se unidade inclui `mm` ou `d1 > 20`, converte de mm para cm multiplicando por `0.1`.
- Se `d2` ausente: `d2 = d1 x 0.7`.
- Se `d3` ausente: `d3 = (d1 + d2) / 2`.
- Quando `d3` e estimado, o parâmetro e marcado como estimado.

Observação atual: `chooseVolume` ordena por data crescente e pega o primeiro volume válido. Isso significa que, na implementacao atual, o volume inicial tende a ser o mais antigo disponível, não necessariamente o exame mais recente.

## 13. Parâmetros imunes

### `delta` - eficiencia de kill imune

Base: `0.05`.

Ajustes:

- PD-L1 disponível:
  - `< 1%`: multiplica por `0.7`.
  - `>= 50%`: multiplica por `1.4`.
- NLR:
  - `< 3`: multiplica por `1.1`.
  - `> 5`: multiplica por `0.75`.
- Linha de tratamento:
  - contem `3`: multiplica por `0.72`.
  - contem `2`: multiplica por `0.88`.

Fonte: `PD-L1/NLR/linha_tratamento`.

### `alpha` - supressao imune tumoral

Base: `0.03`.

Ajustes:

- Pancreas: x `1.5`.
- CPPC: x `1.4`.
- Triplo negativo: x `1.3`.
- Renal: x `0.9`.
- Melanoma BRAF V600 positivo: x `1.0`.
- Ki-67 > 60: x `1.2`.

Marcado como estimado, pois e proxy de supressao imune tumoral.

### `eta` - reserva medular

Regras:

- Leucocitos < 2000 ou neutrofilos < 1000: `0.04`, reserva crítica.
- Leucocitos < 4000 ou neutrofilos < 2000: `0.08`, reserva comprometida.
- Caso preservado: `0.12`.
- Se faltam leucocitos/neutrofilos: `0.08`, estimado.

### `mu` - morte natural imune

Base: `0.02`.

- ECOG 2: x `1.15`.
- ECOG >= 3: x `1.35`.

### `K` - capacidade de suporte

- Pancreas ou gastrico: `2000 cm3`.
- Cerebro/medula: `500 cm3`.
- Default: `1000 cm3`.

## 14. Modelo matematico EDO

O sistema principal usa tres variáveis biologicas e uma variavel observada:

- `T`: tumor viavel.
- `M`: massa inflamatoria/imune local.
- `I`: estado/resposta imune.
- `V = T + M`: volume radiológico observado.

Para compatibilidade com telas e histórico, os envelopes `c_p*` continuam representando `V`.

### Derivada tumoral viavel

```txt
dT/dt = r x T x (1 - T/K) - delta x I x T
```

### Derivada inflamatoria

```txt
dM/dt = betaInflammation x I x T / (inflammationEta + T) - gammaInflammation x M
```

### Derivada imune

```txt
dI/dt = sigma + (rho x I x T)/(eta + T) - mu x I - alpha x T x I
        + inflammationImmuneFeedback x M/(inflammationEta + M)
```

### Estado inicial

```txt
initialState = [T0, M0, max(5, linfocitos / 20)]
V0 = T0 + M0
```

### Conversao para parâmetros `clinical` e `ode`

O backend retorna dois blocos:

- `model.clinical`: parâmetros em escala clínica/interpretable.
- `model.ode`: parâmetros ajustados para integracao numerica.

Regras em `buildModelParameters`:

- `r` recebe reducao por tratamento: `r x (1 - rReduction)`.
- `delta` recebe boost por tratamento: `delta x (1 + deltaBoost)`.
- `alpha` recebe reducao por tratamento: `alpha x (1 - alphaReduction)`.
- `betaInflammation` recebe boost por imunoterapia.
- `gammaInflammation` recebe reducao por imunoterapia, simulando infiltrado mais persistente.
- `ode.delta = deltaClinical / 100`, mínimo `0.0001`.
- `ode.sigma = sigma x 20`, mínimo `0.4`.
- `ode.eta = max(10, immuneState)`.
- `ode.alpha = alphaClinical / 100`, mínimo `0.00005`.

## 15. Integracao RK4 e Monte Carlo

### Integracao deterministica

`deterministicTrajectory` usa RK4:

- `dt = stepHours / 24`.
- `steps = horizonDays / dt`.
- Retorna pontos:
  - `t`
  - `C`
  - `I`

### Monte Carlo

`runMonteCarlo`:

- Recebe `initialState`, `params`, `n`, `horizonDays`, `stepHours`, `sigmas`, `seed`.
- Para cada rodada, amostra parâmetros com ruido gaussiano:
  - `parametro_amostrado = max(0, parâmetro + gaussian * sigma)`.
- Integra cada trajetoria.
- Gera envelope percentilico.

Percentis sintetizados:

- `p1`
- `p5`
- `p10`
- `p50`
- `p90`
- `p95`
- `p99`

Para cada ponto:

- `c_p1`, `c_p5`, `c_p10`, `c_p50`, `c_p90`, `c_p95`, `c_p99`
- `i_p1`, `i_p5`, `i_p10`, `i_p50`, `i_p90`, `i_p95`, `i_p99`

### Sigmas padrão na simulação real

Quando `runSimulationForPatient` e chamado:

```txt
sigma_r = max(0.0001, r x 0.1)
sigma_delta = max(0.00001, delta x 0.1)
sigma_rho = max(0.001, rho x 0.08)
```

Tambem e calculada uma trajetoria baseline sem tratamento para comparacao.

## 16. Projeção terapeutica

`calculateTreatmentProjection(selectedTreatments, parameters, profile)` calcula:

- Curvas de concentracao dos agentes.
- Efeito por agente via Hill.
- Efeito combinado.
- Bliss.
- STC.
- Ajustes de toxicidade por condicao do paciente.
- Efeitos nos parâmetros biologicos (`rReduction`, `deltaBoost`, `alphaReduction`).
- Warnings.

### Quando não há tratamento selecionado

Retorna:

- `selected: []`
- `concentrationCurves: []`
- `agentEffects: []`
- `bliss: null`
- `stc: 0`
- `parameterEffects: { rReduction: 0, deltaBoost: 0, alphaReduction: 0 }`
- `warnings: []`

### Curva de concentracao

Para cada agente:

```txt
kel = 0,693 / half_life_hours
cmax = cmax_reference x doseFactor
concentration(t) = cmax x exp(-kel x horas)
```

Pontos gerados:

- 0h
- 12h
- 24h
- 36h
- 48h
- 60h
- 72h
- 84h
- 96h
- 108h
- 120h
- 132h
- 144h

### Fator de dose

Base: `1`.

Ajustes:

- Se `dose_formula` contem BSA: multiplica por `BSA / 1.73`.
- Se `dose_formula` contem CrCl ou `clearance_type = renal`: multiplica por `clamp(CrCl / 90, 0.45, 1.15)`.
- Se `clearance_type = hepatic` e bilirrubina > 1.5: multiplica por `0.75`.
- Limite mínimo final: `0.25`.

### Efeito Hill

```txt
E = Emax x Q^n / (EC50^n + Q^n)
efeito_normalizado = E / Emax, limitado entre 0 e 1
```

### Efeito combinado

```txt
combinedEffect = 1 - produto(1 - efeito_i)
```

### Bliss

Para pelo menos dois efeitos:

```txt
expected = Ea + Eb - Ea x Eb
index = realEffect - expected
```

Classificação:

- `synergy`: real > esperado.
- `antagonism`: real < esperado.
- `additivity`: aproximadamente igual.

### STC - Score de Toxicidade Cumulativa

```txt
STC = soma(weight_i x toxicity_i x (1 + amplification_i))
```

Na projeção atual, `weight_i` e o efeito normalizado de cada agente.

### Ajustes de toxicidade do paciente

| Condicao | Acrescimo STC | Órgão |
|---|---:|---|
| Agente renal + CrCl < 60 | `0.15` | Rim |
| Albumina < 3.0 g/dL | `0.10` | Sistemico |
| Agente hepatico + bilirrubina > 1.5 ou ALT/AST > 120 | `0.12` | Figado |
| Dois ou mais tratamentos/agentes | `0.12` | Medula |
| Bliss index > 1.2 | `0.08` | Sistemico |

`adjustedStc` e limitado a `0.99`.

### Efeito terapêutico nos parâmetros

```txt
rReduction = min(0.75, chemoTargetEffect x 0.7 + combinedEffect x 0.18)
deltaBoost = min(0.85, immunoEffect x 0.9)
alphaReduction = min(0.45, targetEffect x 0.35)
```

Onde:

- `chemoTargetEffect`: soma de `responseImpact` de quimioterapia e terapia alvo / 100.
- `immunoEffect`: soma de `responseImpact` de imunoterapia / 100.
- `targetEffect`: soma de `responseImpact` de terapias alvo / 100.

### Warnings terapeuticos

Compoe:

- Warnings cadastrados no tratamento.
- `CrCl < 60 mL/min: revisar ajuste de dose para agentes de clearance renal.`
- `Bilirrubina acima do limite preferencial: revisar agentes hepatotoxicos.`

## 17. Execucao e persistencia da simulação

Função: `runSimulationForPatient(doctorId, patientId, options)`.

Passos:

1. Verifica se o paciente pertence ao médico (`assertPatient`).
2. Le codigos de tratamento.
3. Constroi o gemeo com os tratamentos selecionados.
4. Bloqueia se houver tratamentos indisponiveis/incompativeis.
5. Bloqueia combinacoes conflitantes.
6. Executa Monte Carlo com tratamento.
7. Executa Monte Carlo baseline sem tratamento.
8. Monta payload para IA.
9. Gera narrativa com IA local ou fallback.
10. Monta `parametersUsed`.
11. Marca simulacoes antigas como `is_latest = false`.
12. Insere nova linha em `simulation_trajectories`.
13. Retorna a linha salva.

### Bloqueio de tratamentos indisponiveis

Se `twin.treatmentProjection.unavailable` tiver elementos, retorna erro:

- HTTP `400`
- Codigo `INCOMPATIBLE_TREATMENT`
- Mensagem: tratamento incompativel ou sem biomarcador confirmado.

### Bloqueio de combinacoes conflitantes

Grupos de conflito:

- `pd1_pdl1`: alternativas isoladas PD-1/PD-L1; escolher uma ou usar protocolo combinado cadastrado.
- `kras_g12c`: sotorasibe/adagrasibe; simular uma alternativa por vez.
- `egfr_tki`: alternativas EGFR TKI.
- `alk_tki`: alternativas ALK TKI.

### Tabela `simulation_trajectories`

Campos principais:

- `id`
- `patient_id`
- `trajectory_data`
- `n`
- `horizon_days`
- `step_hours`
- `parameters_used`
- `is_latest`
- timestamps.

### `parameters_used`

Atualmente salva:

```ts
{
  source: "real_patient_documents_and_exams",
  clinicalProfile,
  clinicalParameters,
  modelParameters,
  metrics,
  confidence,
  evidenceSummary,
  treatmentProjection,
  baselineTrajectoryData,
  aiNarrative
}
```

## 18. Narrativa por IA local

Arquivo: `backend/src/modules/simulation/aiNarrative.js`.

Provider primario:

- Ollama.
- URL: `env.OLLAMA_BASE_URL`.
- Modelo: `env.OLLAMA_MODEL`, default `mistral:latest`.
- Timeout: `env.OLLAMA_TIMEOUT_MS`, mas com mínimo efetivo de `30000ms` na narrativa do gemeo.
- Temperatura: `0.1`.
- Sem streaming.

Prompt sistemico atual:

- Responder em português.
- Agir como oncologista clínico analisando relatório de simulação computacional.
- Ser direto e clínico.
- Máximo 180 palavras.
- Gerar exatamente 4 paragrafos curtos com titulos:
  - `[ESTADO ATUAL]`
  - `[IMPACTO DO TRATAMENTO]`
  - `[ATENCAO CLINICA]`
  - `[PROXIMO PASSO]`
- Usar números calculados.
- Não inventar dados.
- Linguagem de nota médica, não de IA.

O payload e truncado para `12000` caracteres antes de enviar ao Ollama.

### Fallback local

Se Ollama não responde:

- Provider: `calculo_local`.
- Usa tendencias disponíveis:
  - NLR.
  - IAMT.
  - r.
- Se há tratamento, cita nomes dos tratamentos e orienta revisar curva e toxicidades.
- Se não há tratamento, orienta confirmar tendencias por imagem, hemograma e marcadores metabólicos.

## 19. Confiança do modelo

Função: `buildConfidence(parameters, metrics, documents, exams)`.

Calcula:

```txt
score = parametros_individualizados / parametros_totais * 100
```

Parâmetros considerados sao aqueles em `parameters` que contem a propriedade `estimated`.

Zonas:

| Score | Zona |
|---:|---|
| `>= 75` | `verde` |
| `>= 55` | `amarela` |
| `>= 35` | `laranja` |
| `< 35` | `vermelho` |

Retorna:

- `score`
- `zone`
- `calibrationStage`
- `individualizedParameters`
- `estimatedParameters`
- `realDataSources.documents`
- `realDataSources.exams`

## 20. Estágio de calibracao

Em `buildMetrics`:

| Número de snapshots | Stage |
|---:|---|
| `>= 8` | `individualizado` |
| `>= 4` | `calibrado` |
| `>= 1` | `inicial` |
| `0` | `insuficiente` |

No aprendizado online por paciente:

| Treinos acumulados | Stage |
|---:|---|
| `>= 10` | `individualizado` |
| `>= 5` | `calibrado` |
| `>= 2` | `inicial` |
| `< 2` | `insuficiente` |

## 21. Modelo visual

`buildVisualModel` cria:

- `primaryOrgan`: órgão tumoral principal.
- `surveillanceOrgans`: figado, rins e medula ossea.
- `individuality`: parâmetros individualizados e estimados.

### Órgão principal por perfil

| Perfil/texto | Órgão |
|---|---|
| pulmao, CPNPC, CPPC | Pulmoes |
| mama | Mama |
| colorretal, colon, reto | Colon e reto |
| pancreas | Pancreas |
| gastrico, estomago | Estomago |
| renal, rim | Rins |
| prostata | Prostata |
| melanoma | Pele |
| default | Sítio tumoral |

### Intensidade tumoral visual

```txt
volumeScore = normalize(volume, 1, 200) ou 0.35 se ausente
growthScore = normalize(r, 0.008, 0.082) ou 0.25 se ausente
alertScore = normalize(alertLevel, 0, 3)
intensity = clamp(0.22 + volumeScore*0.42 + growthScore*0.28 + alertScore*0.08, 0.18, 1)
```

### Intensidade projetada em 90 dias

```txt
treatmentEffect = rReduction*0.55 + alphaReduction*0.20 + deltaBoost*0.15
projectedIntensity90d = clamp(baselineIntensity - treatmentEffect, 0.12, 1)
```

### Órgãos de vigilância

1. Figado:
   - Base: bilirrubina, ALT, AST e risco textual de órgão.
   - Threshold exibido: `ALT/AST >= 5x LSN ou bilirrubina >= 3 mg/dL exige revisão clínica imediata.`

2. Rins:
   - Base: CrCl.
   - Threshold exibido: `CrCl < 60 mL/min sinaliza necessidade de revisar dose de agentes renais.`

3. Medula ossea:
   - Base: plaquetas e reserva medular.
   - Threshold exibido: `Neutrofilos < 1.000/uL ou plaquetas < 50.000/uL indicam risco hematologico elevado.`

Severidade:

- `HIGH`: intensidade >= 0.78.
- `MODERATE`: intensidade >= 0.50.
- `LOW`: abaixo de 0.50.

## 22. Biblioteca terapeutica atual

Total atual: **38 protocolos/tratamentos**.

Categorias:

- `immunotherapy`
- `chemotherapy`
- `targeted`
- `hormone`
- `procedure`

### Como a biblioteca e filtrada

`availableTreatmentsForProfile(profile)`:

1. Filtra por câncer (`cancers`).
2. Filtra por subtipo (`subtypes`).
3. Remove tratamento se alguma exclusao estiver satisfeita.
4. Checa requisitos obrigatórios (`requires`).
5. Checa requisitos de aviso (`warningRequires`).
6. Retorna o objeto UI para o frontend.

Cada tratamento UI contem:

- `id`
- `nome`
- `categoria`
- `descricao`
- `indicação`
- `risco`
- `icone`
- `perfis`
- `biomarcadores`
- `personalização`
- `impactoResposta`
- `impactoRisco`
- `orr`
- `pfsMeses`
- `osMeses`
- `toxicidadeBase`
- `orgaosRisco`
- `monitoramento`
- `tempoEfeito`
- `warnings`
- `agents`

### Tabela completa da biblioteca

| Codigo | Nome | Categoria | Canceres | Subtipos | Requisitos | Requisitos de aviso | Exclusoes | Risco | Impacto resposta | Impacto risco | Agentes |
|---|---|---|---|---|---|---|---|---|---:|---:|---|
| `pembro_nsclc_high_pdl1` | Pembrolizumabe | immunotherapy | pulmao | cpnpc_adenocarcinoma, cpnpc_escamoso, cpnpc | pd_l1>=50 | - | egfr=positive, alk=positive, ros1=positive | médio | 24 | 18 | Pembrolizumabe |
| `carbo_pacli_pembro_nsclc_squamous` | Pembrolizumabe + Carboplatina + Paclitaxel | chemotherapy | pulmao | cpnpc_escamoso, cpnpc | - | pd_l1 | - | alto | 32 | 42 | Pembrolizumabe, Carboplatina, Paclitaxel |
| `carbo_pemetrex_pembro_nsclc_adeno` | Pembrolizumabe + Carboplatina + Pemetrexede | chemotherapy | pulmao | cpnpc_adenocarcinoma | - | pd_l1 | egfr=positive, alk=positive | alto | 30 | 38 | Pembrolizumabe, Carboplatina, Pemetrexede |
| `osimertinibe_egfr` | Osimertinibe | targeted | pulmao | cpnpc_adenocarcinoma, cpnpc | egfr=positive | - | - | médio | 36 | 20 | Osimertinibe |
| `alectinibe_alk` | Alectinibe | targeted | pulmao | cpnpc_adenocarcinoma, cpnpc | alk=positive | - | - | médio | 34 | 18 | Alectinibe |
| `sotorasibe_kras_g12c` | Sotorasibe | targeted | pulmao, pancreas, colorretal | cpnpc_adenocarcinoma, cpnpc, adenocarcinoma, colorretal | kras_g12c=positive | - | - | médio | 24 | 18 | Sotorasibe |
| `adagra_kras_g12c` | Adagrasibe | targeted | pulmao, pancreas, colorretal | cpnpc_adenocarcinoma, cpnpc, adenocarcinoma, colorretal | kras_g12c=positive | - | - | médio | 25 | 22 | Adagrasibe |
| `nivolumabe_nsclc_2l` | Nivolumabe | immunotherapy | pulmao | cpnpc_adenocarcinoma, cpnpc_escamoso, cpnpc | - | - | - | médio | 18 | 18 | Nivolumabe |
| `atezolizumabe_nsclc_2l` | Atezolizumabe | immunotherapy | pulmao | cpnpc_adenocarcinoma, cpnpc_escamoso, cpnpc | - | - | - | médio | 17 | 17 | Atezolizumabe |
| `durvalumabe_maintenance_nsclc` | Durvalumabe | immunotherapy | pulmao | cpnpc_adenocarcinoma, cpnpc_escamoso, cpnpc | - | pd_l1 | - | médio | 16 | 15 | Durvalumabe |
| `nivo_ipi_nsclc` | Nivolumabe + Ipilimumabe | immunotherapy | pulmao | cpnpc_adenocarcinoma, cpnpc_escamoso, cpnpc | - | - | - | médio | 30 | 34 | Nivolumabe, Ipilimumabe |
| `carbo_pacli_nsclc_squamous` | Carboplatina + Paclitaxel | chemotherapy | pulmao | cpnpc_escamoso, cpnpc | - | - | - | alto | 22 | 38 | Carboplatina, Paclitaxel |
| `carbo_gem_nsclc_squamous` | Carboplatina + Gencitabina | chemotherapy | pulmao | cpnpc_escamoso, cpnpc | - | - | - | alto | 21 | 40 | Carboplatina, Gencitabina |
| `docetaxel_nsclc_2l` | Docetaxel | chemotherapy | pulmao | cpnpc_adenocarcinoma, cpnpc_escamoso, cpnpc | - | - | - | alto | 10 | 35 | Docetaxel |
| `vinorelbina_nsclc` | Vinorelbina | chemotherapy | pulmao | cpnpc_adenocarcinoma, cpnpc_escamoso, cpnpc | - | - | - | alto | 12 | 24 | Vinorelbina |
| `docetaxel_ramucirumabe_nsclc_2l` | Docetaxel + Ramucirumabe | chemotherapy | pulmao | cpnpc_adenocarcinoma, cpnpc_escamoso, cpnpc | - | - | - | alto | 16 | 38 | Docetaxel, Ramucirumabe |
| `pembro_carbo_nabpac_nsclc_squamous` | Pembrolizumabe + Carboplatina + nab-Paclitaxel | chemotherapy | pulmao | cpnpc_escamoso, cpnpc | - | pd_l1 | - | alto | 31 | 40 | Pembrolizumabe, Carboplatina, nab-Paclitaxel |
| `gencitabina_nsclc_late` | Gencitabina | chemotherapy | pulmao | cpnpc_adenocarcinoma, cpnpc_escamoso, cpnpc | - | - | - | alto | 11 | 22 | Gencitabina |
| `erlotinibe_egfr` | Erlotinibe | targeted | pulmao | cpnpc_adenocarcinoma, cpnpc | egfr=positive | - | - | médio | 28 | 22 | Erlotinibe |
| `lorlatinibe_alk_ros1` | Lorlatinibe | targeted | pulmao | cpnpc_adenocarcinoma, cpnpc | qualquer: alk=positive ou ros1=positive | - | - | médio | 31 | 24 | Lorlatinibe |
| `capmatinibe_met` | Capmatinibe | targeted | pulmao | cpnpc_adenocarcinoma, cpnpc | met_exon14=positive | - | - | médio | 27 | 22 | Capmatinibe |
| `selpercatinibe_ret` | Selpercatinibe | targeted | pulmao | cpnpc_adenocarcinoma, cpnpc | ret=positive | - | - | médio | 32 | 16 | Selpercatinibe |
| `dabraf_tram_lung_braf` | Dabrafenibe + Trametinibe | targeted | pulmao | cpnpc_adenocarcinoma, cpnpc | braf_v600=positive | - | - | médio | 29 | 24 | Dabrafenibe, Trametinibe |
| `carbo_etop_atezo_sclc` | Carboplatina + Etoposido + Atezolizumabe | chemotherapy | pulmao | cppc | - | - | - | alto | 34 | 42 | Carboplatina, Etoposido, Atezolizumabe |
| `folfox_bev_crc` | FOLFOX + Bevacizumabe | chemotherapy | colorretal | colorretal | - | - | - | alto | 28 | 35 | Oxaliplatina, 5-FU, Bevacizumabe |
| `cetux_folfiri_crc_ras_wt` | Cetuximabe + FOLFIRI | targeted | colorretal | colorretal | ras=wild_type | - | ras=mutated, kras=positive, nras=positive | médio | 30 | 30 | Cetuximabe, Irinotecano |
| `pembro_msi_crc` | Pembrolizumabe | immunotherapy | colorretal, gastrico, pancreas, outro, prostata | - | msi=positive | - | - | médio | 32 | 20 | Pembrolizumabe |
| `trastuz_lapat_crc_her2` | Trastuzumabe + Lapatinibe | targeted | colorretal | colorretal | her2=positive; ras=wild_type | - | ras=mutated | médio | 28 | 25 | Trastuzumabe, Lapatinibe |
| `folfirinox_pancreas` | FOLFIRINOX | chemotherapy | pancreas | adenocarcinoma | - | bilirubin | - | alto | 30 | 45 | Oxaliplatina, Irinotecano, 5-FU |
| `gem_nab_pancreas` | Gencitabina + nab-Paclitaxel | chemotherapy | pancreas | adenocarcinoma | - | - | - | alto | 26 | 38 | Gencitabina, nab-Paclitaxel |
| `olaparib_brca_pancreas` | Olaparibe | targeted | pancreas, mama, prostata | - | brca=positive | - | - | médio | 24 | 22 | Olaparibe |
| `trast_pert_doc_mama_her2` | Trastuzumabe + Pertuzumabe + Taxano | targeted | mama | - | her2=positive | - | - | médio | 34 | 36 | Trastuzumabe, Pertuzumabe, Docetaxel |
| `cdk46_luminal_mama` | Inibidor CDK4/6 + terapia endocrina | hormone | mama | luminal | er_pr=positive | - | her2=positive | baixo | 26 | 20 | Palbociclibe/Ribociclibe/Abemaciclibe, Terapia endocrina |
| `nivo_ipi_melanoma` | Nivolumabe + Ipilimumabe | immunotherapy | melanoma, renal | - | - | - | - | médio | 34 | 38 | Nivolumabe, Ipilimumabe |
| `braf_mek_melanoma` | BRAF/MEK combinado | targeted | melanoma | - | braf_v600=positive | - | - | médio | 36 | 26 | Dabrafenibe/Encorafenibe, Trametinibe/Binimetinibe |
| `pembro_axitinib_renal` | Pembrolizumabe + Axitinibe | targeted | renal | celulas_claras | - | - | - | médio | 32 | 32 | Pembrolizumabe, Axitinibe |
| `adt_enzalutamide_prostate` | ADT + Enzalutamida | hormone | prostata | - | - | - | - | baixo | 26 | 18 | ADT, Enzalutamida |
| `ngs_review_solid` | Painel molecular amplo (NGS) | procedure | outro, pulmao, mama, melanoma, renal, colorretal, gastrico, pancreas, prostata | - | - | - | - | baixo | 4 | 2 | Painel molecular |

## 23. Aprendizado de maquina por paciente

O projeto já tem um modulo de ML online por paciente, independente da narrativa IA.

Arquivos:

- `backend/src/engine/patientLearning.js`
- `backend/src/modules/learning/service.js`

### Features usadas

| Feature | Escala |
|---|---:|
| `nlr` | 5 |
| `deltaNlr` | 60 |
| `ldhRate` | 80 |
| `iamt` | 2 |
| `siri` | 1 |
| `zMax` | 3.5 |
| `confluence` | 1 |
| `pFailure72h` | 0.35 |
| `alertLevel` | 3 |

Cada feature e normalizada por sua escala e limitada entre `-4` e `4`.

### Pesos iniciais

```txt
nlr: 0.12
deltaNlr: 0.18
ldhRate: 0.10
iamt: 0.12
siri: -0.08
zMax: 0.18
confluence: 0.18
pFailure72h: 0.14
alertLevel: 0.16
```

### Predicao

Modelo: regressao logistica online.

```txt
score = soma(weight_i x feature_i) + bias
probability = sigmoid(score)
```

### Rotulo observado

```txt
label = 1 se:
  overall_alert_level >= 2
  OU nlr_alert_level >= 2
  OU zMax >= 2.5
caso contrario, label = 0
```

### Treinamento online

Quando existe snapshot anterior:

1. O snapshot atual fornece o rotulo observado.
2. As features do snapshot anterior sao usadas como input de treino.
3. Atualiza pesos por gradiente:

```txt
gradient = erro x feature + l2 x peso_atual
next_weight = peso_atual - learningRate x gradient
bias = bias - learningRate x erro
```

Padroes:

- `learningRate = 0.08`
- `l2 = 0.002`

Tambem salva:

- evento `online_update`
- evento `prediction`
- `last_prediction`
- fatores dominantes
- confiança
- resumo gerado por IA local quando disponível.

### Confiança do aprendizado

```txt
confidence = clamp(0.15 + trainingCount x 0.085, 0.15, 0.95)
```

## 24. Pipeline de exames e recalibracao

Quando um exame e criado, `enqueueExamProcessing(examId)` agenda `processExam`.

`processExam`:

1. Busca exame, paciente, estado do paciente e histórico.
2. Roda EKF com `runExamEKF`.
3. Calcula biomarcadores:
   - NLR.
   - Delta NLR.
   - LDH rate.
   - IAMT.
   - SIRI.
4. Calcula Z-scores.
5. Calcula score de confluencia.
6. Busca probabilidade recente de falência 72h.
7. Calcula nível geral de alerta.
8. Insere `biomarker_snapshots`.
9. Processa pesos terapeuticos se houver terapias ativas.
10. Atualiza aprendizado online por paciente.
11. Cria alerta se nível >= 1.
12. Atualiza `patient_state`.
13. Regera simulação quando:
    - exame e tomografia; ou
    - não há simulação recente; ou
    - última simulação tem mais de 3 dias.
14. Marca exame como processado.

### EKF

O EKF usa:

- Derivada: `pseudoProgressionSystemDerivatives`.
- Estado atual: `patient_state.state_vector`.
- Covariancia: `p_matrix`.
- Ruido de processo: `q_matrix`.
- Ruido de medida baseado em `trust_weight`.
- Matriz de medida 2x3, variando por tipo de exame.
- `dt = 0.25`.

Observações por tipo:

- `tomografia`: mede `[T+M, I atual]`.
- `hemograma`: mede `[T+M, lymphocytes / 20]`.
- `ctdna`: mede `[T, I atual]`, tratando ctDNA como proxy de tumor viavel.
- Outros: `[T+M, I atual]`.

## 25. Job sintetico periodico

`startSimulationJob()` roda cron:

```txt
0 */6 * * *
```

Ou seja, a cada 6 horas.

`runSyntheticPropagation`:

1. Busca pacientes ativos.
2. Busca `patient_state`.
3. Propaga um passo RK4 com `dt = 0.25`.
4. Atualiza `state_vector` e `last_propagated_at`.
5. Busca última simulação ou cria uma por `persistSimulation`.
6. Calcula risco de falência 72h com `c_p90`.
7. Se `pFailure >= 0.35`, cria alerta nível 3 `synthetic_projection`, caso ainda não exista alerta ativo igual.

## 26. Gate pre-simulação no frontend

Arquivo: `src/utils/simulationGate.ts`.

O gate roda no frontend e controla:

- Exibicao do botao Simular.
- Modal pre-simulação.
- Trava de rota direta para `/simulação`.
- Indicador de confiança na tela.

Estados:

| Estado | Significado |
|---:|---|
| `0` | Cadastro incompleto. |
| `1` | Dados clínicos presentes, exames insuficientes. |
| `2` | Mínimos atendidos, confiança parcial; exige confirmação. |
| `3` | Alta confiança; simula diretamente. |

Campos clínicos obrigatórios avaliados:

- ECOG.
- Peso.
- Altura.
- Data do diagnóstico original.
- Intenção terapeutica.
- Modalidade.
- Linha de tratamento.
- Histórico e motivo de troca quando linha exige.

Tambem avalia:

- Hematologico completo.
- Função renal.
- Função hepática.
- Lise tumoral/metabolico.
- Imagem com trajetoria.
- Anatomopatologico/grau.
- Marcador tumoral especifico.
- Requisitos por modalidade.
- Requisitos por tumor.
- Bloqueios clínicos independentes.

Observação importante: o gate e uma camada frontend. O backend bloqueia tratamentos incompativeis na execucao, mas nem todas as pendências do gate frontend sao revalidadas como bloqueio duro no backend.

## 27. Fluxo da tela de Ensaio In Silico

Rota: `/pacientes/:id/simulação`.

### Carregamento inicial

1. Busca paciente.
2. Busca documentos.
3. Avalia gate.
4. Se rota foi acessada diretamente e gate não permite, exibe tela de bloqueio.
5. Busca:
   - `getPatientDigitalTwin(patientId)`
   - `listPatientSimulationTreatments(patientId)`
6. Define:
   - `digitalTwin`
   - `latestSimulation`
   - `tratamentosDisponiveis`
7. Remove tratamentos já aplicados que não estejam mais disponíveis na biblioteca filtrada.

### Selecao de tratamento

O médico pode:

- Clicar em um tratamento.
- Arrastar tratamento para o paciente virtual.

Antes de aplicar, o frontend tambem checa conflitos:

- PD-1/PD-L1 isolados entre si.
- KRAS G12C entre si.
- EGFR TKI entre si.
- ALK TKI entre si.

Depois de aplicar, o sistema mostra mensagem de pendência:

```txt
N tratamento(s) prontos para simulação. Clique em Executar e salvar simulação para calcular EDO, Monte Carlo e Llama.
```

### Execucao

Botao em `SimulationActions` chama `handleRecalculate`.

Ele executa:

```ts
runPatientSimulation(patient.id, {
  treatmentCodes: tratamentos.map(item => item.id),
  n: 1000,
  horizonDays: 168,
  stepHours: 12
})
```

Depois:

- Atualiza `latestSimulation`.
- Recarrega `digitalTwin`.
- Exibe mensagem de sucesso ou erro.

### Simulação pendente

`simulacaoPendente` fica verdadeiro quando:

- Há tratamentos aplicados; e
- Os ids aplicados não batem com os codigos da última simulação salva.

## 28. Resumo visual no frontend

`buildSummary` monta `SimulationSummary`.

Se não há tratamento:

- `chanceResposta = 0`
- `toxicidade = 0`
- `benefício = 0`
- Curva 90d sem volumes reais.
- Mensagem para executar simulação.

Se há tratamento e simulação salva:

- Le `latestSimulation.parameters_used`.
- Usa `treatmentProjection`.
- Usa `confidence`.
- Usa `aiNarrative`.
- Usa envelope de trajetoria salvo.
- Usa baseline sem tratamento salvo.

### Pontos de curva

Busca pontos mais proximos de:

- Hoje (`t = 0`).
- 30 dias.
- 60 dias.
- 90 dias.

Usa `c_p50` como valor central.

### Percentual visual `tumor90d`

```txt
tumor90d[i] = (volume_i / volume_inicial) x 100
```

Limitado entre `2` e `100`.

### Delta por ponto

```txt
deltaPercent = (volume_i / volume_inicial - 1) x 100
```

Cores:

- `verde`: delta <= -30%.
- `amarelo`: delta < 0%.
- `laranja`: delta = 0 ou sem dado.
- `vermelho`: delta > 0%.

### Chance de resposta visual

```txt
projectedDrop = clamp((1 - volume_90d / volume_inicial) x 100, 0, 94)
```

### Toxicidade visual

```txt
toxicidade = clamp(STC x 100, 8, 96)
```

Se STC ausente, fallback:

```txt
fallback = soma(impactoRisco) / 100
```

### Risco

`getRiskByToxicity`:

- `>= 68`: alto.
- `>= 38`: médio.
- abaixo: baixo.

### Interação

- Alta se Bliss for `synergy` ou toxicidade >= 68.
- Moderada se Bliss for `antagonism` ou toxicidade >= 38.
- Baixa caso contrario.

### Benefício clínico ajustado

`calculateAdjustedClinicalBenefit` usa:

- ORR média da literatura quando disponível.
- Caso contrario, média de `impactoResposta`.
- Caso contrario, queda projetada.

Multiplicadores:

- Imunoterapia + PD-L1 >= 50: x `1.35`.
- Imunoterapia + PD-L1 >= 1: x `1.10`.
- EGFR TKI + EGFR positivo: x `1.20`.
- BRAF/MEK + BRAF V600 positivo: x `1.15`.
- MSI/dMMR positivo com tratamento relevante: x `1.40`.
- KRAS G12C positivo com sotorasibe/adagrasibe: x `1.10`.
- ECOG >= 2: x `0.80`.
- 3L/3L+/terceira linha: x `0.70`.
- `r > 0.06`: x `0.85`.
- NLR > 5: x `0.80`.

Resultado limitado entre `0` e `95`.

## 29. Relatório PDF

`DadosRelatorio` contem:

- Identificação do paciente.
- Idade, CPF, data de diagnóstico, intenção terapeutica, linha, BSA, CrCl.
- Contexto oncológico.
- Tratamentos aplicados.
- Racional terapêutico.
- Interpretação mecanistica.
- Segurança.
- Biomarcadores.
- Recomendacao.
- Simulação clínica.
- Limites do modelo.
- Assinatura.

### Simulação clínica no relatório

Inclui:

- Modelo: `EDO (Lotka-Volterra modificado) + Filtro de Kalman Estendido + Monte Carlo (1.000 trajetorias)`.
- Confiança do modelo.
- Parâmetros individualizados.
- Parâmetros estimados.
- Benefício.
- Toxicidade.
- ORR de literatura.
- PFS mediano.
- OS mediano.
- Janela terapeutica.
- Projeção 90d.
- Comparativo 90d.
- Órgãos de risco.
- Monitoramento.
- Narrativa clínica.

### Janela terapeutica

```txt
razao = benefício / toxicidade
```

- `> 1.2`: benefício claramente favorável.
- `0.8 a 1.2`: equilibrio incerto.
- `< 0.8`: risco supera benefício estimado.

### Codigo de autenticidade

Gerado por hash simples a partir de:

- `paciente.id`
- data de geracao
- benefício
- toxicidade
- ids dos tratamentos aplicados.

## 30. Persistencia e cache no frontend

`src/utils/api.ts` usa:

- `getPatientDigitalTwin`: cache de leitura de 5 segundos.
- `listPatientSimulationTreatments`: cache de leitura de 5 segundos.
- `runPatientSimulation`: POST sem cache, inválida cache de leitura após sucesso.

Quando uma simulação e executada:

- A API retorna a linha salva.
- O frontend atualiza `latestSimulation`.
- O frontend busca novamente o `digitalTwin` para refletir efeitos e última simulação.

## 31. Configuracao de ambiente relevante

Backend (`backend/src/config/env.js`):

| Variavel | Default |
|---|---|
| `NODE_ENV` | `development` |
| `PORT` | `3000` |
| `DATABASE_URL` | `postgresql://gemeo_user:gemeo_pass@localhost:5432/gemeo_digital` |
| `DB_SCHEMA` | `gemeo_app` |
| `JWT_SECRET` | `dev-access-secret` |
| `JWT_REFRESH_SECRET` | `dev-refresh-secret` |
| `CORS_ORIGIN` | `http://localhost:5173` |
| `OLLAMA_BASE_URL` | `http://127.0.0.1:11434` |
| `OLLAMA_MODEL` | `mistral:latest` |
| `OLLAMA_TIMEOUT_MS` | `15000` |
| `ANTHROPIC_MODEL` | `claude-3-5-sonnet-latest` |
| `AUTH_RATE_LIMIT_MAX` | `30` |
| `API_RATE_LIMIT_MAX` | `600` |

Observação: `ANTHROPIC_API_KEY` existe no schema, mas a narrativa atual do gemeo digital usa Ollama/fallback, não Anthropic.

Servidor:

- `backend/server.js` escuta em `HOST || 127.0.0.1`.
- Porta vem de `env.PORT`.
- Inicializa `startSimulationJob()`.

## 32. Estado atual do README

O `README.md` atual ainda descreve o projeto como frontend com dados mockados e sem backend/API real. Isso esta desatualizado em relacao ao codigo atual.

Na implementacao real atual:

- Existe backend Express.
- Existe banco PostgreSQL/Knex.
- Existem rotas reais de simulação.
- Existe motor matematico backend.
- Existe persistencia de trajetorias.
- Existe IA local via Ollama.
- Existe aprendizado online por paciente.

## 33. Modulo de pseudoprogressao imunologica

Esta geracao adiciona um modulo explicito de pseudoprogressao para pacientes em imunoterapia ou em cenarios nos quais a imagem pode aumentar por inflamacao local. A mudanca principal e separar o estado biológico interno do que a tomografia enxerga.

### 33.1 Arquitetura proposta

O motor anterior tratava a variavel tumoral como uma carga unica. A nova arquitetura preserva a compatibilidade com esse desenho, mas altera o estado principal do Monte Carlo e do EKF para:

- `T(t)`: tumor viavel, ou massa de celulas tumorais ativas.
- `M(t)`: massa inflamatoria associada a imunoterapia, incluindo linfocitos infiltrantes, edema e inflamacao local.
- `I(t)`: atividade imune efetora.
- `V(t)`: volume radiológico observado.

A equacao observacional e:

```text
V(t) = T(t) + M(t)
```

O frontend e os fluxos antigos continuam lendo `c_p50`, `c_p90` e demais percentis como volume observado. Internamente, o envelope do Monte Carlo agora tambem salva:

- `tumor_p*`: percentis de `T(t)`.
- `inflam_p*`: percentis de `M(t)`.
- `observed_p*`: percentis de `V(t)`.
- `c_p*`: alias retrocompativel de `V(t)`.

### 33.2 Equacoes completas

O arquivo `backend/src/engine/odes.js` inclui `pseudoProgressionSystemDerivatives`:

```text
dT/dt = r*T*(1 - T/K) - delta*I*T

dM/dt = betaInflammation*I*T/(inflammationEta + T) - gammaInflammation*M

dI/dt = sigma + rho*I*T/(eta + T) - mu*I - alpha*T*I
        + inflammationImmuneFeedback*M/(inflammationEta + M)

V(t) = T(t) + M(t)
```

Fundamentacao biológica:

- `T(t)` cresce por logistica tumoral e cai por morte imune mediada por `delta*I*T`.
- `M(t)` aumenta quando há tumor antigenico e atividade imune simultanea, representando infiltrado, edema e inflamacao; depois resolve por `gammaInflammation*M`.
- `I(t)` permanece baseado no modelo tumor-imune original, com pequeno feedback inflamatorio para representar ativacao local.
- `V(t)` e o que a imagem observa, portanto tomografia não atualiza diretamente apenas `T`.

### 33.3 Alteracoes nas entidades de dominio

Parâmetros novos em `buildParameters`:

- `M0`: estimativa inicial da massa inflamatoria.
- `betaInflammation`: intensidade de infiltracao imune.
- `gammaInflammation`: velocidade de resolucao inflamatoria.
- `ctDNA`: proxy de tumor viavel quando disponível.
- `ctDNA_delta`: variação seriada do ctDNA.

Modelo salvo em `model`:

- `modelVersion = tumor_immune_pseudo_progression_v1`.
- `stateVariables = [T_viable_tumor, M_inflammatory_mass, I_immune_activity]`.
- `observedEquation = V(t)=T(t)+M(t)`.
- `initialState = [T0, M0, I0]`.

Saida nova em `pseudoprogression`:

- `ppi`: indice de pseudoprogressao de 0 a 100.
- `classification`: classificação clínica.
- `confidence`: confiança da leitura.
- `initial` e `projected`: volumes de tumor viavel, massa inflamatoria e volume observado.
- `deltas`: variacoes percentuais de `T`, `M`, `V` e ctDNA.
- `components`: contribuicoes internas para o PPI.
- `justification`: texto clínico rastreavel.

### 33.4 Alteracoes no banco de dados

A migration `backend/migrations/015_pseudoprogression_module.js` adiciona em `patient_state`:

- `beta_inflammation`
- `gamma_inflammation`
- `inflammation_eta`
- `inflammation_immune_feedback`
- `model_version`
- `state_components`

E adiciona em `simulation_trajectories`:

- `pseudoprogression_index`
- `pseudoprogression_classification`
- `pseudoprogression_confidence`
- `viable_tumor_volume`
- `inflammatory_volume`
- `observed_volume`

Estados antigos `[C, I]` sao convertidos em tempo de execucao para `[T, M, I]`, usando uma fracao inflamatoria inicial conservadora. Isso preserva histórico e evita reset de pacientes existentes.

### 33.5 Alteracoes no motor de simulação

`backend/src/engine/montecarlo.js` agora seleciona automaticamente:

- `singleSystemDerivatives` para estados antigos de duas variáveis.
- `pseudoProgressionSystemDerivatives` quando o estado tem tres variáveis ou `model_type = pseudo_progression_v1`.

O Monte Carlo continua produzindo envelope percentilico, mas agora para `C/V`, `T`, `M` e `I`. As incertezas amostradas incluem `r`, `delta`, `rho`, `betaInflammation` e `gammaInflammation`.

`backend/src/modules/exams/pipeline.js` atualiza o EKF:

- Tomografia mede `[T+M, I]`.
- Hemograma mede `[T+M, I]`, usando linfocitos como proxy de `I`.
- ctDNA mede `[T, I]`, pois ctDNA e tratado como proxy mais próximo de massa tumoral viavel.

`backend/src/jobs/simulationJob.js` tambem propaga `[T, M, I]` para não sobrescrever o estado novo em propagacoes periodicas.

### 33.6 PPI e interpretação clínica

O `PseudoProgressionIndex` usa escala 0 a 100. Componentes atuais:

- Atividade imune composta por SIRI, NLR e presenca de imunoterapia.
- Aumento radiológico recente de `V`.
- Queda estimada de `T`.
- Queda de ctDNA quando seriado.
- Fracao inflamatoria `M/V`.

Cenarios:

- `T` caindo, `M` subindo, `V` subindo e PPI alto: `Pseudoprogressao provavel`.
- `T` subindo, `M/V` baixo e `V` subindo: `Progressão tumoral provavel`.
- `T` caindo, `M` não subindo e `V` caindo: `Resposta terapeutica provavel`.
- Sinais mistos: `Pseudoprogressao possível` ou `Padrão indeterminado`.

### 33.7 Estrategia de calibracao dos parâmetros

Calibracao inicial:

- `M0` parte de fracao do volume observado e aumenta com imunoterapia, PD-L1 alto, NLR favorável e tumores com maior resposta imune esperada.
- `betaInflammation` aumenta com modalidade imunoterapica, PD-L1 alto, SIRI maior, melanoma, renal e pulmao.
- `gammaInflammation` diminui com ECOG pior e NLR alto, simulando resolucao inflamatoria mais lenta.

Calibracao seriada:

- Imagem atualiza `V=T+M`.
- ctDNA seriado ajuda a deslocar a estimativa para `T`.
- Hemograma/SIRI/NLR atualizam atividade imune.
- O EKF ajusta o estado completo e o Monte Carlo projeta incerteza.

Limite clínico: esta calibracao ainda e heuristica/prototipal. Ela melhora coerencia biológica, mas não substitui critério iRECIST, revisão radiologica, sintomas, tempo de tratamento e confirmação seriada.

### 33.8 Saidas visuais e relatório

A tela de ensaio in silico agora exibe:

- PPI.
- Classificação de pseudoprogressao.
- Confiança.
- Tumor viavel estimado.
- Massa inflamatoria estimada.
- Volume observado.
- Justificativa clínica.

O PDF exportavel tambem inclui a secao de pseudoprogressao com os mesmos campos principais.

## 34. Limitacoes tecnicas e clínicas importantes

1. O sistema ainda e prototipo.
2. Muitos parâmetros sao proxies ou estimativas quando exames faltam.
3. A biblioteca terapeutica tem números internos de impacto, ORR/PFS/OS parciais e não deve ser interpretada como guideline completo.
4. A inferencia de biomarcadores por texto/regex pode errar se o OCR/documento estiver ruim.
5. A classificação de status molecular por texto e heuristica.
6. O gate frontend e robusto visualmente, mas nem todos seus requisitos sao revalidados no backend.
7. A narrativa IA pode falhar; o fallback e deterministico.
8. O modelo EDO segue simplificado, agora com estado principal `[T, M, I]` para pseudoprogressao; ainda não e um modelo validado prospectivamente.
9. `expandedSystemDerivatives` existe, mas a simulação persistida atual usa `pseudoProgressionSystemDerivatives` para o estado principal e preserva `singleSystemDerivatives` apenas como compatibilidade.
10. A propagacao sintetica a cada 6h usa `patient_state`, não reconstrucao completa por documentos.
11. A documentacao clínica externa não esta versionada dentro do codigo como diretriz formal.
12. O volume inicial escolhido atualmente tende ao primeiro volume válido em ordem temporal crescente.
13. `SIRI` pode ser calculado parcialmente quando ctDNA esta ausente, com ctDNA tratado como zero e nota de incompletude.
14. O ML online aprende a partir de snapshots e alertas derivados; não e aprendizado supervisionado com desfecho clínico real confirmado.
15. A confiança do modelo agora e decomposta em qualidade de dados, completude clínica, estabilidade matematica, variância simulada e completude do modelo; ainda assim não equivale a validação prospectiva.

## 35. Resumo operacional da geracao atual

Em termos praticos, quando o médico entra na simulação:

1. O frontend verifica o gate clínico.
2. O backend monta o gemeo com dados reais disponíveis.
3. O backend filtra tratamentos compativeis com perfil tumoral e biomarcadores.
4. O médico aplica tratamentos por clique ou drag-and-drop.
5. O frontend marca a simulação como pendente.
6. O médico clica para executar e salvar.
7. O backend valida tratamentos e conflitos.
8. O backend ajusta parâmetros tumor-imune conforme tratamento.
9. O backend executa Monte Carlo de 168 dias com passo de 12h e 1000 trajetorias, separando `T`, `M`, `I` e `V=T+M`.
10. O backend executa baseline sem tratamento.
11. O backend gera narrativa clínica com Ollama ou fallback.
12. O backend salva a trajetoria e parâmetros usados.
13. O frontend recalcula o resumo visual e o card de pseudoprogressao a partir da trajetoria salva.
14. O paciente virtual exibe intensidade tumoral, órgãos de vigilância e tratamentos aplicados.
15. O painel de resultados mostra benefício, toxicidade, interação, curva 90d e recomendacoes.
16. O painel de resultados tambem mostra confidence breakdown, sensitivity analysis e fontes de incerteza quando a simulação nova esta salva.
17. O relatório PDF consolida contexto, tratamentos, simulação clínica, limites e assinatura.

## 36. RFC-002: scientific readiness e auditabilidade

A geracao atual inclui uma camada incremental de prontidão cientifica sem quebrar compatibilidade com API, banco e frontend existentes.

### Modulos adicionados

| Modulo | Função |
|---|---|
| `backend/src/modules/science/evidenceRegistry.js` | Registry versionado de formulas, evidência, origem, validação e revisão. |
| `backend/src/modules/science/biomarkerEngine.js` | Normalizacao de biomarcadores, unidades, qualidade, missing values, inconsistencias e provenance. |
| `backend/src/modules/science/parameterGenerator.js` | Enriquecimento dos parâmetros com value, confidence, origin, estimated, method, source_document, timestamp, version e formula. |
| `backend/src/modules/science/tumorStrategies.js` | Strategy por tipo tumoral para melanoma, NSCLC, renal, urotelial, HNSCC e default. |
| `backend/src/modules/science/confidenceEngine.js` | Confidence decomposta: DataQuality, ClinicalConfidence, MathematicalConfidence, SimulationConfidence, ModelCompleteness e OverallConfidence. |
| `backend/src/modules/science/explainability.js` | Explicacao das contribuicoes do PPI e da confiança. |
| `backend/src/modules/science/sensitivity.js` | Análise local de sensibilidade após Monte Carlo. |
| `backend/src/modules/science/parameterOptimizer.js` | Arquitetura pronta para otimizadores futuros; hoje funciona com priors. |
| `backend/src/modules/science/regulatoryMetadata.js` | Metadados LGPD, SaMD, ISO 14971, IEC 62304 e versoes. |

### Fluxo novo

```txt
Documentos/Exames
-> Evidence Builder
-> Biomarker Engine
-> Patient Features
-> Patient Parameter Generator
-> Tumor Strategy
-> Digital Twin
-> Monte Carlo / EKF / PPI
-> Confidence + Sensitivity + Explainability
-> Persistencia auditavel
```

### Persistencia nova

A migration `016_scientific_readiness_metadata.js` adiciona em `simulation_trajectories`:

- `scientific_evidence`
- `parameter_provenance`
- `confidence_breakdown`
- `sensitivity_analysis`
- `uncertainty_propagation`
- `regulatory_metadata`

Esses campos tambem sao preservados dentro de `parameters_used`, garantindo retrocompatibilidade com telas e APIs que já consumiam a simulação salva.

### Limites da RFC-002 nesta etapa

- A Strategy modifica parâmetros por multiplicadores rastreaveis; ainda não e calibrada com coortes reais.
- `beta(t)` e `gamma(t)` estao representados por parâmetros dinamicos preparados para evoluir; funcoes temporais mais ricas ainda dependem de dados seriados e validação.
- A sensibilidade atual e local por perturbacao deterministica de +/-10%, não uma análise global Sobol.
- O ParameterOptimizer esta arquitetado para MLE, Bayesian Optimization, Particle Filter, MCMC e Variational Bayes, mas nesta geracao opera apenas com priors.
- Evidence levels indicam o nível da base usada; não implicam que o produto esteja clinicamente validado.

## 37. Checklist de manutencao futura

Para evoluir a próxima geracao com mais segurança:

- Mover o gate clínico completo para backend tambem.
- Versionar cada formula e parâmetro com identificador.
- Separar valores de literatura de valores heuristico-prototipais.
- Adicionar testes de unidade para `digitalTwin.js`.
- Validar OCR/extração com exemplos reais e negativos.
- Criar auditoria de qual documento sustentou cada parâmetro.
- Exibir no frontend quando `V0`, `r`, `SIRI`, `CrCl` e `BSA` estao estimados.
- Adicionar desfechos clínicos reais para treinar ML com labels confirmados.
- Corrigir README para refletir backend, banco, Ollama e motor atual.
- Adicionar endpoint backend de pre-simulação/gate.
- Persistir versao do motor em `simulation_trajectories.parameters_used`.
- Documentar clinicamente a fonte de cada protocolo na biblioteca terapeutica.
