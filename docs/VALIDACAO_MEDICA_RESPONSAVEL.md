# Roteiro de avaliacao medica responsavel

## Estado do sistema

O OncoNexo e um prototipo academico de apoio a decisao. Nao esta clinicamente validado, nao e uma prescricao, nao realiza diagnostico e nao substitui oncologista, radiologista, patologista, farmacista, diretrizes, bula ou discussao multidisciplinar.

A avaliacao abaixo deve ser conduzida por medico responsavel usando apenas casos sinteticos ou dados previamente anonimizados e autorizados. Uma demonstracao bem-sucedida nao constitui validacao clinica.

## Identificacao da avaliacao

- Medico avaliador:
- CRM/UF:
- Especialidade:
- Instituicao:
- Data e hora:
- Versao do aplicativo:
- Versao do motor:
- Identificador/checksum da simulacao:
- Caso sintetico/anonimizado utilizado:

## Checklist obrigatoria por caso

Marcar `Conforme`, `Nao conforme` ou `Nao aplicavel` e registrar justificativa.

1. Identidade, idade, sexo, tumor, histologia, estadio, intencao terapeutica, linha, ECOG, peso e altura conferem com a fonte.
2. Cada biomarcador usado possui exame, data, unidade, faixa de referencia, pagina/trecho e revisao humana identificaveis.
3. Nenhum valor extraido por OCR alimentou o modelo sem confirmacao do profissional.
4. Exames ausentes, antigos, conflitantes ou com baixa confianca foram sinalizados corretamente.
5. Conversoes de unidade, NLR, clearance, BSA e demais derivados sao matematicamente plausiveis.
6. O volume tumoral e a comparacao temporal correspondem ao laudo radiologico; RECIST/iRECIST nao foram inferidos sem dados suficientes.
7. A pseudoprogressao foi apresentada como hipotese probabilistica, nao como conclusao, e somente em contexto clinico pertinente.
8. Tratamentos exibidos sao cenarios elegiveis para comparacao, nao recomendacoes automaticas.
9. Alvos moleculares, contraindicacoes, interacoes, funcao renal/hepatica e reserva medular foram conferidos.
10. Toxicidades previstas, intervalos de confianca e cenarios extremos sao clinicamente coerentes.
11. Parametros individualizados e estimados por populacao estao separados e rastreaveis.
12. A qualidade dos dados e a completude justificam o nivel de confianca mostrado.
13. A seed, versao, checksum e dados usados permitem reproduzir a simulacao.
14. Interface e PDF exibem exatamente o mesmo resultado persistido.
15. Campos ausentes aparecem como `Nao informado` ou `Nao disponivel`, nunca como valor ficticio.
16. A narrativa nao contradiz tabelas, graficos, exames ou alertas.
17. O resultado foi comparado com diretriz atual, bula, prontuario completo e julgamento independente.
18. A decisao final foi registrada pelo profissional, inclusive quando diverge da simulacao.

## Cenários minimos de avaliacao

- Dados completos e seriados, com resultado esperado estavel.
- Segundo exame que confirma a previsao anterior.
- Segundo exame que diverge fortemente e exige recalibracao.
- OCR incorreto corrigido pelo medico, com recálculo imediato do estado.
- Biomarcador com unidade incompatível ou faixa ausente.
- Neutropenia, plaquetopenia, disfuncao renal e hepatica relevantes.
- Terapia alvo sem marcador confirmatorio.
- Imunoterapia com aumento radiologico inicial e evidencia discordante de ctDNA/biomarcador.
- Dados insuficientes, exigindo baixa confianca e limitacao explicita.
- IA local desligada, comprovando continuidade do prontuario e da simulacao matematica.
- Duas execucoes identicas, comprovando seed e resultado central identicos.
- Backup, alteracao posterior e restauracao.

## Criterios para interromper a avaliacao

Interromper e registrar nao conformidade se ocorrer qualquer um destes eventos:

- dado nao revisado altera nivel de alerta ou simulacao;
- resultado sem origem documental ou unidade;
- divergencia entre interface e PDF;
- tratamento inelegivel apresentado como preferivel;
- incerteza omitida ou heuristica apresentada como evidencia;
- campo ficticio para suprir dado ausente;
- falha que exponha dados de outro usuario;
- perda, corrupcao ou restauracao incompleta de dados.

## Parecer final do medico

- [ ] Adequado apenas para nova rodada tecnica com casos sinteticos.
- [ ] Adequado para estudo observacional retrospectivo com protocolo aprovado.
- [ ] Necessita correcoes antes de qualquer avaliacao adicional.
- [ ] Reprovado para o uso proposto.

Limitacoes identificadas:

Decisao e justificativa independente:

Assinatura presencial: ____________________________________

CRM/UF: ____________________  Data: ____________________

## Etapas posteriores

Antes de uso assistencial real, ainda sao necessarios protocolo de validacao, comite de etica quando aplicavel, governanca LGPD, analise de risco, definicao regulatoria SaMD, validacao externa multicentrica, calibracao, avaliacao de vies, usabilidade com profissionais e monitoramento pos-implantacao.
