/**
 * Reaplica o parser de laudo nos documentos já salvos (extracted_text).
 * Uso: npx tsx scripts/reprocess-document-biomarkers.js [nomePaciente]
 */
import db from '../src/config/db.js';
import {
  extrairBiomarcadoresLaudo,
  extrairMetadadosLaudo,
  normalizarTextoLaudo,
  resumoClinicoLimpo,
} from '../../src/utils/labReportParser.ts';

const filtroNome = process.argv[2] || '%Vitor%';

const paciente = await db('patients').where('name', 'ilike', filtroNome).first();
if (!paciente) {
  console.error('Paciente não encontrado:', filtroNome);
  process.exit(1);
}

const documentos = await db('patient_documents')
  .where({ patient_id: paciente.id })
  .orderBy('uploaded_at', 'desc');

for (const doc of documentos) {
  if (!doc.extracted_text) {
    console.log('Skip (sem OCR):', doc.file_name);
    continue;
  }

  const texto = normalizarTextoLaudo(doc.extracted_text);
  const biomarcadores = extrairBiomarcadoresLaudo(texto);
  const metadados = extrairMetadadosLaudo(texto);
  const structured = {
    ...(typeof doc.structured_data === 'object' && doc.structured_data ? doc.structured_data : {}),
    tipo_exame: metadados.tipoExame || doc.structured_data?.tipo_exame || 'Hemograma completo',
    tipoExame: metadados.tipoExame || doc.structured_data?.tipoExame || 'Hemograma completo',
    laboratorio: metadados.laboratorio,
    data_coleta: metadados.dataColeta,
    data_resultado: metadados.dataResultado,
    medico_responsavel: metadados.medico,
    crm: metadados.crm,
    convenio: metadados.convenio,
    metadados_laudo: metadados,
  };

  const tipoExame = structured.tipo_exame;
  const resumoAntigo = doc.clinical_summary || '';
  const clinicalSummary =
    resumoClinicoLimpo(resumoAntigo, tipoExame) ||
    (biomarcadores.length
      ? `${tipoExame} com ${biomarcadores.length} biomarcador(es) reprocessado(s) do OCR.`
      : resumoAntigo);

  await db('patient_documents')
    .where({ id: doc.id })
    .update({
      extracted_biomarkers: JSON.stringify(biomarcadores),
      structured_data: JSON.stringify(structured),
      clinical_summary: clinicalSummary,
      extracted_text: texto,
      updated_at: new Date(),
    });

  console.log('OK', doc.file_name, biomarcadores.map((b) => `${b.nome}=${b.valor} ${b.unidade}`).join('; '));
}

console.log('Paciente:', paciente.name, `(${documentos.length} documento(s))`);
process.exit(0);
