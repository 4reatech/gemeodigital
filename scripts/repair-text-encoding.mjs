import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const WRITE = process.argv.includes('--write');
const TEXT_EXTENSIONS = new Set(['.css', '.html', '.js', '.json', '.md', '.ts', '.tsx']);
const IGNORED_DIRECTORIES = new Set(['.git', 'coverage', 'dist', 'node_modules']);
const CP1252_SPECIAL_BYTES = new Map([
  [0x20ac, 0x80], [0x201a, 0x82], [0x0192, 0x83], [0x201e, 0x84],
  [0x2026, 0x85], [0x2020, 0x86], [0x2021, 0x87], [0x02c6, 0x88],
  [0x2030, 0x89], [0x0160, 0x8a], [0x2039, 0x8b], [0x0152, 0x8c],
  [0x017d, 0x8e], [0x2018, 0x91], [0x2019, 0x92], [0x201c, 0x93],
  [0x201d, 0x94], [0x2022, 0x95], [0x2013, 0x96], [0x2014, 0x97],
  [0x02dc, 0x98], [0x2122, 0x99], [0x0161, 0x9a], [0x203a, 0x9b],
  [0x0153, 0x9c], [0x017e, 0x9e], [0x0178, 0x9f],
]);
const UTF8_DECODER = new TextDecoder('utf-8', { fatal: true });

function suspiciousScore(value) {
  const matches = value.match(/(?:Ã[\u0080-\u00bf]|Â[\u0080-\u00bf]|â[\u0080-\u00bf\u0152\u0153\u0160\u0161\u0178\u017d\u017e\u0192\u02c6\u02dc\u2013-\u203a\u20ac\u2122]|ð[\u0080-\u00bf\u0152\u0153\u0160\u0161\u0178\u017d\u017e\u0192\u02c6\u02dc\u2013-\u203a\u20ac\u2122]|ï[\u0080-\u00bf]|�)/g);
  return matches?.length ?? 0;
}

function encodeWindows1252(value) {
  const bytes = [];
  for (const character of value) {
    const codePoint = character.codePointAt(0);
    if (codePoint <= 0xff) {
      bytes.push(codePoint);
      continue;
    }
    const specialByte = CP1252_SPECIAL_BYTES.get(codePoint);
    if (specialByte === undefined) return null;
    bytes.push(specialByte);
  }
  return Uint8Array.from(bytes);
}

function decodeOnce(value) {
  const bytes = encodeWindows1252(value);
  if (!bytes) return value;
  try {
    return UTF8_DECODER.decode(bytes);
  } catch {
    return value;
  }
}

function repairToken(token) {
  let current = token;
  for (let pass = 0; pass < 3; pass += 1) {
    const before = suspiciousScore(current);
    if (!before) break;
    const decoded = decodeOnce(current);
    const after = suspiciousScore(decoded);
    if (decoded === current || after >= before || decoded.includes('�')) break;
    current = decoded;
  }
  return current;
}

function repairText(text) {
  // Keep non-breaking spaces inside the candidate because they can represent
  // the final byte of sequences such as "Ã\u00a0" (the mojibake form of "à").
  return text.replace(/[^ \t\r\n]+/g, repairToken);
}

async function collectFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isDirectory() && IGNORED_DIRECTORIES.has(entry.name)) continue;
    const absolutePath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectFiles(absolutePath));
    else if (TEXT_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) files.push(absolutePath);
  }
  return files;
}

const files = await collectFiles(ROOT);
const changed = [];
for (const file of files) {
  const original = await readFile(file, 'utf8');
  const repaired = repairText(original);
  if (repaired === original) continue;
  changed.push(path.relative(ROOT, file));
  if (WRITE) await writeFile(file, repaired, 'utf8');
}

console.log(`${WRITE ? 'Arquivos corrigidos' : 'Arquivos que precisam de correção'}: ${changed.length}`);
for (const file of changed) console.log(file);
