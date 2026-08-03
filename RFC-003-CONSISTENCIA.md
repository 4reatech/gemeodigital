# RFC-003 - Consistência e Reprodutibilidade da Simulação

## Estado implementado

A geração preditiva do Gêmeo Digital possui uma única fonte de verdade: o registro persistido em `simulation_trajectories`. O frontend e o PDF não recalculam benefício, toxicidade, trajetória tumoral ou PPI.

Antes da execução, a interface apresenta somente:

- qualidade e completude dos dados;
- biomarcadores identificados;
- tratamentos elegíveis;
- parâmetros estimados;
- limitações e dados ausentes.

## Reprodutibilidade

O backend produz um fingerprint SHA-256 canônico a partir de:

- paciente e perfil clínico;
- parâmetros individualizados e estimados;
- modelo e estado inicial;
- métricas e evidências clínicas;
- códigos dos tratamentos selecionados;
- número de trajetórias, horizonte e passo temporal;
- sigmas de incerteza;
- versão do motor.

Datas técnicas voláteis de geração não entram no fingerprint. Novos documentos, exames, valores, tratamentos, parâmetros ou versão do motor alteram o fingerprint.

A seed é derivada deterministicamente do fingerprint. Uma execução com fingerprint já aprovado reutiliza o registro existente, incluindo narrativa, distribuição e checksum. A rota de reprodução torna um registro histórico novamente ativo sem recalcular seus valores.

## Persistência

A migration `017_simulation_consistency_rfc003.js` adiciona:

- `simulation_seed` e `baseline_seed`;
- `input_fingerprint` e `engine_version`;
- `sampled_parameters`;
- `result_summary`;
- `audit_result` e `audit_status`;
- `report_allowed`;
- `result_checksum`.

`sampled_parameters` contém os parâmetros efetivamente sorteados em cada trajetória tratada e de baseline.

## Incerteza

O resumo persistido publica valor esperado, IC95%, P10, P50 e P90 para:

- tumor viável T(t);
- massa inflamatória M(t);
- volume observado V(t);
- toxicidade;
- benefício terapêutico comparado ao baseline sem tratamento;
- resposta tumoral;
- PPI.

O envelope Monte Carlo inclui os percentis 1, 2,5, 5, 10, 25, 50, 75, 90, 95, 97,5 e 99.

## PPI

O PPI continua explicitamente classificado como heurística não validada clinicamente (`LEVEL_D`). A versão RFC-003:

- calcula o índice em cada trajetória Monte Carlo;
- usa a mediana da distribuição como valor central;
- limita cada componente normalizado;
- propaga a incerteza dos parâmetros;
- aplica suavização temporal de 75% do valor atual e 25% do PPI anterior quando há nova entrada clínica;
- mantém valor, classificação, componentes e justificativa rastreáveis.

## Auditoria bloqueante

Após cada execução, `simulationAudit.js` valida:

- seed e fingerprint;
- ordem temporal das trajetórias;
- finitude e não negatividade dos estados;
- consistência entre carga total e volume observado;
- limites e ordenação de IC95%;
- escala e coerência clínica do PPI;
- unidades;
- presença dos textos obrigatórios do relatório.

Falhas são registradas com contexto no logger, persistidas em `audit_result` e definem `report_allowed=false`. Interface e PDF só são liberados quando `audit_status=passed`.

## Compatibilidade

As colunas e endpoints anteriores permanecem disponíveis. Simulações antigas são classificadas como `legacy` e precisam ser executadas novamente para gerar o resumo RFC-003 e liberar o relatório.

O OncoNexo permanece um protótipo de pesquisa e apoio visual. Os resultados não substituem julgamento médico nem constituem recomendação terapêutica automatizada.
