# Amadurecimento da Biblioteca Terapêutica do OncoNexo

**Data da auditoria:** 10/07/2026
**Versão implementada do catálogo:** `2026.07.10-research-catalog-v1`
**Escopo:** biblioteca terapêutica, tratamentos personalizados, rastreabilidade, segurança clínica e preparação para validação.

## 1. Conclusão executiva

O OncoNexo ainda não deve apresentar sua biblioteca como "oficial" ou como base suficiente para prescrição. O estado atual é adequado para **pesquisa, demonstração tecnológica e simulação exploratória supervisionada**, desde que as limitações permaneçam visíveis.

Uma biblioteca clinicamente madura não é apenas uma lista de medicamentos. Cada protocolo precisa vincular, no mínimo:

- tumor, histologia, estágio, intenção e linha terapêutica;
- biomarcadores obrigatórios e critérios de exclusão;
- agentes, doses, vias, dias de administração, ciclos e ajustes;
- função renal, hepática, medular e cardíaca necessária;
- indicação regulatória atual e jurisdição;
- diretriz, bula e evidência que sustentam o uso;
- toxicidades e monitoramento padronizados;
- versão, validade, autor da revisão e histórico de alterações;
- parâmetros matemáticos usados pelo Gêmeo Digital e o nível de validação desses parâmetros.

O ponto mais importante é separar quatro afirmações diferentes:

1. **O medicamento existe e está registrado.**
2. **O protocolo é descrito por uma diretriz ou instituição.**
3. **O protocolo é elegível para este paciente.**
4. **O protocolo possui representação matemática validada no Gêmeo Digital.**

Uma afirmação não implica automaticamente as demais.

## 2. Inventário atual

O código contém 79 entradas terapêuticas. Como alguns protocolos cobrem mais de um tumor, as contagens abaixo se sobrepõem:

| Grupo | Entradas relacionadas |
|---|---:|
| Pulmão | 25 |
| Mama | 11 |
| Colorretal | 13 |
| Pâncreas | 10 |
| Gástrico | 9 |
| Próstata | 8 |
| Renal | 7 |
| Melanoma | 6 |
| Tumor-agnóstico | 6 |
| Outros | 3 |

Antes desta mudança, os protocolos eram definidos em código e os tratamentos que não atendiam aos biomarcadores eram simplesmente removidos da resposta. Isso causava dois problemas:

- o médico interpretava a lista curta como ausência de opções;
- não era possível distinguir "não cadastrado" de "cadastrado, mas bloqueado por falta de dado".

Os números de `responseImpact`, `toxicityImpact`, Emax, EC50, meia-vida e demais parâmetros presentes no arquivo atual **não constituem uma biblioteca clínica oficialmente validada**. Vários são aproximações de pesquisa. ORR, PFS e OS só podem ser exibidos como valores de literatura quando houver uma fonte específica do estudo e população correspondente.

## 3. O que foi implementado

### 3.1 Camada de evidência do catálogo

Cada tratamento curado agora recebe:

- versão do catálogo;
- origem (`curated` ou `custom`);
- nível da referência clínica;
- nível de evidência do modelo matemático;
- status de validação;
- status de revisão por especialista;
- situação regulatória;
- fontes públicas rastreáveis;
- limitações explícitas.

Os tratamentos atuais foram marcados como `research_only_not_clinically_validated` e o modelo como `LEVEL_D`. Isso é intencional: a existência de uma bula ou diretriz não valida os coeficientes internos da simulação.

### 3.2 Catálogo visível com elegibilidade

A API agora devolve:

- total de opções relevantes ao tumor;
- opções habilitadas;
- opções bloqueadas;
- protocolos curados;
- protocolos personalizados;
- versão e declaração de uso do catálogo.

Tratamentos bloqueados permanecem visíveis e informam o motivo, por exemplo:

- `Dado obrigatório ausente: her2`;
- `Critério obrigatório não atendido: ras`;
- `Critério de exclusão identificado: egfr`;
- `Sem protocolo-base com parâmetros matemáticos rastreáveis`.

O motor continua aceitando somente opções elegíveis.

### 3.3 Protocolo personalizado persistido

Foi criada a tabela `custom_treatment_protocols`, vinculada ao médico e opcionalmente ao paciente. O cadastro guarda:

- nome, tumor, modalidade, indicação e mecanismo;
- agentes;
- linha e intenção terapêutica;
- dose e intervalo informados;
- biomarcadores e monitoramento;
- protocolo-base;
- fonte e nível de evidência;
- situação regulatória informada;
- off-label e experimental;
- status de simulação, motivo de bloqueio e versão;
- aceite explícito da limitação do modelo.

Também foi criada `custom_treatment_audit_events`, que registra criação e arquivamento com ator, horário e fotografia do registro.

### 3.4 Regra de liberação matemática

Um protocolo personalizado só pode alimentar a simulação quando:

1. possui um protocolo-base do catálogo;
2. os agentes informados coincidem exatamente com os agentes da base;
3. os requisitos moleculares e clínicos da base são atendidos;
4. o profissional confirma que se trata de uma aproximação de pesquisa.

Se os agentes mudarem ou não houver base, o protocolo é salvo como **registro clínico não simulável**.

Quando simulável, ele:

- herda os parâmetros da base;
- recebe penalidade de 18 pontos na confiança;
- aumenta em 30% a incerteza paramétrica propagada;
- aparece no relatório como `custom_approximation_from_curated_base`;
- não herda ORR, PFS ou OS como previsão individual;
- informa que dose, intervalo e duração ainda não recalibram automaticamente o PK/PD.

## 4. Como construir uma biblioteca realmente oficial

### 4.1 Não existe uma única fonte universal

Para uso no Brasil, a governança deve combinar:

| Camada | Fonte principal | Função |
|---|---|---|
| Registro e bula | Anvisa | indicação aprovada, dose, contraindicações e segurança |
| Conduta pública brasileira | CONITEC, PCDT e DDT | contexto SUS e critérios nacionais |
| Síntese de evidência | NCI PDQ e diretrizes licenciadas | linhas, populações e estudos |
| Terminologia oncológica | NCI Thesaurus | códigos de agentes, doenças e combinações |
| Normalização medicamentosa | RxNorm, quando aplicável | ingrediente, força e forma farmacêutica |
| Toxicidade | CTCAE | nome e graduação de eventos adversos |
| Interoperabilidade | HL7 FHIR | catálogo, protocolo, prescrição e proveniência |
| Protocolo local | comissão de oncologia/farmácia | disponibilidade, padronização e regras institucionais |

NCCN, ESMO, SBOC e bases comerciais podem ser essenciais, mas exigem análise de licença antes de ingestão, reprodução ou redistribuição.

### 4.2 Dados mínimos por entrada oficial

Cada versão de protocolo deve possuir:

- identificador imutável e código externo (NCIt/RxCUI quando disponível);
- nome humano e nome normalizado;
- tumor, CID-10, ICD-O e histologia;
- estágio, cenário, intenção e linha;
- população incluída e excluída;
- biomarcadores com método, ponto de corte e unidade;
- agentes e sequência de administração;
- dose, unidade, BSA/AUC/peso, via, dias, intervalo e ciclos;
- pré-medicações e suporte;
- ajustes renal, hepático, hematológico e por toxicidade;
- interações e contraindicações;
- monitoramento e limiares de suspensão;
- eventos adversos CTCAE relevantes;
- status Anvisa, SUS, saúde suplementar e institucional;
- fonte específica da indicação e da posologia;
- estudos que sustentam desfechos quantitativos;
- data de vigência, revisão e expiração;
- revisor oncologista, farmacêutico e aprovador institucional;
- status `draft`, `under_review`, `approved`, `retired`;
- versão substituída e motivo da alteração.

### 4.3 Fluxo de governança recomendado

```text
Importação regulatória/diretriz
            ↓
Normalização de terminologia
            ↓
Revisão por farmacêutico oncológico
            ↓
Revisão por oncologista do tumor
            ↓
Validação técnica dos parâmetros
            ↓
Teste com casos clínicos de referência
            ↓
Aprovação institucional assinada
            ↓
Publicação versionada
            ↓
Monitoramento de atualização/retirada
```

Nenhuma alteração publicada deve sobrescrever a versão usada em uma simulação histórica. A simulação precisa conservar uma fotografia completa do protocolo e das fontes.

## 5. Tratamento personalizado: níveis de segurança

### Nível 1 — adaptação institucional de uma base conhecida

Mesmos agentes e mesma finalidade clínica; muda nome local, calendário ou observação operacional. Pode ser simulado como aproximação, com penalidade de confiança. É o nível implementado.

### Nível 2 — nova combinação de agentes conhecidos

Não deve ser simulada apenas somando tratamentos. Exige:

- evidência da combinação;
- ordem e calendário;
- interação PK/PD;
- toxicidade cumulativa;
- regras de dose;
- aprovação por oncologista e farmacêutico;
- conjunto de parâmetros específico.

Até isso existir, deve permanecer bloqueada.

### Nível 3 — novo agente, off-label ou acesso expandido

Deve ser registrado com destaque e sem previsão quantitativa automática. É necessário verificar bula, evidência, autorização institucional, consentimento e farmacovigilância.

### Nível 4 — ensaio clínico

O protocolo deve referenciar número do estudo, braço, versão, centro, critérios, datas e consentimento. Não se deve substituir o protocolo do estudo por parâmetros de um agente "parecido" sem validação e aviso permanente.

## 6. O que ainda falta antes de uso clínico

### Crítico

1. **Revisão formal das 79 entradas.** Cada protocolo precisa de fonte específica, população, linha e versão. Fontes gerais não sustentam números quantitativos.
2. **Remover ou validar coeficientes heurísticos.** `responseImpact`, toxicidade, Emax e EC50 não podem parecer eficácia oficial.
3. **Mover o catálogo curado de código para banco versionado.** O arquivo atual deve virar uma importação inicial, não a fonte operacional definitiva.
4. **Workflow de aprovação.** Exigir dupla revisão por oncologista e farmacêutico antes de status `approved`.
5. **Cobertura clínica.** Faltam tumores e cenários importantes, hematologia, SNC, ginecológicos, cabeça e pescoço, sarcomas, pediatria e cuidados paliativos detalhados.
6. **Validação retrospectiva e prospectiva.** Comparar previsões com resultados observados, por tumor, linha, tratamento e subgrupo.
7. **Avaliação regulatória SaMD.** Definir finalidade pretendida e classe de risco antes de apresentação como suporte à decisão.

### Importante

1. Integrar dose e calendário personalizados ao PK/PD; hoje são registrados, mas não recalibram o modelo.
2. Implementar edição, revisão, assinatura eletrônica, aprovação e reativação de protocolos personalizados.
3. Importar atualizações regulatórias com fila de revisão humana, nunca publicação automática.
4. Criar comparação de versões e alerta de protocolo desatualizado.
5. Implementar terminologia NCIt/RxNorm e exportação FHIR `MedicationKnowledge`, `PlanDefinition` e `Provenance`.
6. Adicionar regras institucionais de disponibilidade, custo, estoque e autorização, sem misturá-las com eficácia.
7. Registrar motivo clínico da escolha e da rejeição de cada cenário.

### Desejável

1. Gestão visual da biblioteca fora da tela de simulação.
2. Painel de cobertura por tumor, linha e biomarcador.
3. Alertas de fonte expirada, retirada regulatória ou estudo superado.
4. Integração com prescrição eletrônica, mantendo simulação e prescrição como atos separados.
5. Farmacovigilância e captura estruturada de CTCAE.

## 7. Validação necessária

### Validação de conteúdo

- concordância entre dois oncologistas por tumor;
- revisão independente de farmácia oncológica;
- teste de 20 a 50 casos por protocolo prioritário;
- casos extremos de função renal/hepática, ECOG e biomarcadores;
- revisão de contraindicações e interações.

### Validação matemática

- identificação estrutural e prática dos parâmetros;
- análise de sensibilidade e incerteza;
- calibração por coorte separada da validação;
- comparação com baselines simples;
- erro previsto versus observado por horizonte;
- estabilidade entre versões e reprodutibilidade por seed.

### Validação de uso

- estudo de usabilidade com oncologistas e farmacêuticos;
- taxa de interpretação correta de bloqueios e incerteza;
- tempo para localizar e cadastrar protocolo;
- erros de seleção e de unidade;
- capacidade de identificar que um cenário é personalizado ou experimental.

## 8. Segurança, ética e regulação

- A RDC 657/2022 da Anvisa trata da regularização de Software como Dispositivo Médico. Se o OncoNexo influenciar diagnóstico, tratamento ou monitoramento, deve haver avaliação formal de enquadramento.
- A documentação técnica deve incluir arquitetura, verificação, validação, cibersegurança, risco, anomalias residuais e associação clínica válida.
- A LGPD exige governança específica para dados sensíveis de saúde, controle de acesso, finalidade, retenção, auditoria e resposta a incidentes.
- A IA local não elimina risco regulatório. Modelo, prompt, versão do Ollama, entrada e saída devem ser auditáveis.
- O médico deve permanecer responsável pela decisão e visualizar claramente dados, fontes, incerteza e limitações.
- Protocolos personalizados não podem ser promovidos automaticamente a padrão institucional.

## 9. Indicadores de maturidade

Medir continuamente:

- percentual de protocolos com fonte específica de indicação;
- percentual com fonte específica de dose;
- percentual com revisão oncologista + farmacêutico;
- idade média da última revisão;
- protocolos vencidos ou retirados;
- cobertura por tumor/linha/biomarcador;
- protocolos personalizados bloqueados, aprovados e usados;
- divergências entre biblioteca e bula/diretriz;
- erro de previsão por protocolo;
- eventos adversos não antecipados;
- taxa de relatórios impedidos pela auditoria.

## 10. Fontes consultadas

- [Bulário Eletrônico da Anvisa](https://www.gov.br/anvisa/pt-br/assuntos/medicamentos/bulas-e-rotulos/bulas-e-rotulos)
- [PCDT da CONITEC](https://www.gov.br/conitec/pt-br/assuntos/avaliacao-de-tecnologias-em-saude/protocolos-clinicos-e-diretrizes-terapeuticas/pcdt)
- [DDT em Oncologia da CONITEC](https://www.gov.br/conitec/pt-br/assuntos/avaliacao-de-tecnologias-em-saude/protocolos-clinicos-e-diretrizes-terapeuticas/ddt)
- [NCI PDQ Adult Treatment Summaries](https://www.cancer.gov/publications/pdq/information-summaries/adult-treatment)
- [NCI Breast Cancer Treatment PDQ](https://www.cancer.gov/types/breast/hp/breast-treatment-pdq)
- [NCI Vocabulary for Cancer Research](https://www.cancer.gov/about-nci/organization/cbiit/vocabulary)
- [NCI Drug Dictionary](https://www.cancer.gov/publications/dictionaries/cancer-drug)
- [NCI CTCAE](https://ctep.cancer.gov/protocoldevelopment/electronic_applications/ctc.htm)
- [FDA Oncology Prescription Drug Labeling](https://www.fda.gov/about-fda/oncology-center-excellence/about-oncology-prescription-drug-labeling)
- [FDA Project Renewal](https://www.fda.gov/about-fda/oncology-center-excellence/project-renewal)
- [DailyMed](https://dailymed.nlm.nih.gov/dailymed/)
- [RxNorm Overview](https://www.nlm.nih.gov/research/umls/rxnorm/overview.html)
- [HL7 FHIR MedicationKnowledge](https://hl7.org/fhir/medicationknowledge.html)
- [HL7 FHIR PlanDefinition](https://hl7.org/fhir/plandefinition.html)
- [HL7 FHIR Provenance](https://hl7.org/fhir/provenance.html)
- [Anvisa: RDC 657/2022 e SaMD](https://www.gov.br/anvisa/pt-br/assuntos/noticias-anvisa/2022/software-como-dispositivo-medico-perguntas-e-respostas/)
- [Ministério da Saúde: LGPD](https://www.gov.br/saude/pt-br/acesso-a-informacao/lgpd)
- [OMS: ética e governança de IA em saúde](https://www.who.int/publications/b/58847)

## 11. Limitação desta entrega

Esta entrega cria governança técnica, transparência, persistência e uma barreira segura para protocolos personalizados. Ela **não transforma automaticamente as 79 entradas em protocolos oficialmente validados**. Essa qualificação depende de revisão clínica multiprofissional, fontes específicas por protocolo, licenciamento de diretrizes quando necessário e validação do modelo com dados reais.
