import db from '../src/config/db.js';
import { extrairBiomarcadoresLaudo } from '../../src/utils/labReportParser.ts';

const p = await db('patients').where('name', 'ilike', '%Vitor%').first();
const d = await db('patient_documents').where({ patient_id: p.id }).orderBy('uploaded_at', 'desc').first();
import { normalizarTextoLaudo } from '../../src/utils/labReportParser.ts';
const t = normalizarTextoLaudo(d.extracted_text);
const leuco = t.slice(t.search(/LEUCOGRAMA/i));
const linhas = leuco.split('\n');
const idx = linhas.findIndex((l) => /Leucócitos\s+p\/?mm/i.test(l));
console.log('idx leuc', idx, 'prev', idx > 0 ? linhas[idx - 1] : 'n/a');
console.log('snippet', linhas.slice(Math.max(0, idx - 2), idx + 2));
console.log('citos lines', linhas.filter((l) => /citos/i.test(l)).slice(0, 8));
console.log('around leuc', linhas.filter((l) => /^(Im|Leuc)/i.test(l.trim())));

const bio = extrairBiomarcadoresLaudo(d.extracted_text);
console.log(JSON.stringify(bio, null, 2));
process.exit(0);
