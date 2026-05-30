/** Formatos aceitos na digitalização de exames (upload clínico). */
export const EXTENSOES_EXAME_ACEITAS = [
  'pdf',
  'jpg',
  'jpeg',
  'png',
  'gif',
  'webp',
  'bmp',
  'tif',
  'tiff',
  'dcm',
  'dicom',
  'doc',
  'docx',
  'csv',
  'txt',
  'tsv',
] as const;

export const MIME_TYPES_EXAME_ACEITOS = [
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'image/bmp',
  'image/tiff',
  'image/x-tiff',
  'application/dicom',
  'application/dicom+json',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/csv',
  'text/plain',
  'text/tab-separated-values',
  'application/octet-stream',
] as const;

export const ACCEPT_EXAME_CLINICO =
  '.pdf,.jpg,.jpeg,.png,.gif,.webp,.bmp,.tif,.tiff,.dcm,.dicom,.doc,.docx,.csv,.txt,' +
  'application/pdf,image/jpeg,image/png,image/gif,image/webp,image/bmp,image/tiff,' +
  'application/dicom,application/msword,' +
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/csv,text/plain';

export const ROTULO_FORMATOS_EXAME =
  'PDF, JPG, PNG, TIFF, DICOM, DOCX, CSV e outros formatos de laudo';

export function extensaoArquivoNome(fileName: string) {
  return fileName.split('.').pop()?.toLowerCase() || '';
}

export function arquivoExameSuportado(file: File) {
  const ext = extensaoArquivoNome(file.name);
  if (EXTENSOES_EXAME_ACEITAS.includes(ext as (typeof EXTENSOES_EXAME_ACEITAS)[number])) return true;
  const mime = (file.type || '').toLowerCase();
  if (MIME_TYPES_EXAME_ACEITOS.some((m) => mime === m || mime.startsWith('image/'))) return true;
  if (mime.includes('dicom')) return true;
  if (['dcm', 'dicom'].includes(ext)) return true;
  return false;
}

export function ehImagemExame(file: File) {
  const ext = extensaoArquivoNome(file.name);
  if (['tif', 'tiff', 'jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp'].includes(ext)) return true;
  return file.type.startsWith('image/');
}

export function ehPdfExame(file: File) {
  return file.type === 'application/pdf' || extensaoArquivoNome(file.name) === 'pdf';
}

export function ehDocxExame(file: File) {
  const ext = extensaoArquivoNome(file.name);
  return (
    ext === 'docx' ||
    ext === 'doc' ||
    file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    file.type === 'application/msword'
  );
}
