/**
 * OCR médico no navegador: PDF escaneado (pdf.js → canvas) + Tesseract (por+eng).
 * Carregamento dinâmico para não bloquear o bundle inicial.
 */

export type OcrProgresso = {
  fase: 'preparando' | 'renderizando' | 'ocr';
  paginaAtual?: number;
  totalPaginas?: number;
  percentual?: number;
  mensagem: string;
};

export type ResultadoOcr = {
  texto: string;
  paginasProcessadas: number;
};

const MAX_OCR_BYTES = 22 * 1024 * 1024;
const MAX_PAGINAS_OCR = 8;
const ESCALA_RENDER = 2;
const LIMIAR_CONFIANCA_MEDIA = 42;

let workerOcr: import('tesseract.js').Worker | null = null;
let workerOcrPromise: Promise<import('tesseract.js').Worker> | null = null;
let pdfjsModulo: typeof import('pdfjs-dist') | null = null;

function limparTextoOcr(texto: string) {
  return texto
    .replace(/\f/g, '\n')
    .replace(/[|]{2,}/g, ' ')
    .replace(/[^\S\r\n]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function obterPdfJs() {
  if (!pdfjsModulo) {
    pdfjsModulo = await import('pdfjs-dist');
    pdfjsModulo.GlobalWorkerOptions.workerSrc = new URL(
      'pdfjs-dist/build/pdf.worker.min.mjs',
      import.meta.url,
    ).href;
  }
  return pdfjsModulo;
}

async function obterWorkerOcr() {
  if (workerOcr) return workerOcr;
  if (!workerOcrPromise) {
    workerOcrPromise = (async () => {
      const { createWorker, PSM } = await import('tesseract.js');
      const worker = await createWorker('por+eng', 1, {
        logger: () => {},
      });
      await worker.setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        preserve_interword_spaces: '1',
      });
      workerOcr = worker;
      return worker;
    })();
  }
  return workerOcrPromise;
}

async function renderizarPaginaPdf(
  page: import('pdfjs-dist').PDFPageProxy,
  scale: number,
): Promise<HTMLCanvasElement> {
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const context = canvas.getContext('2d', { alpha: false });
  if (!context) throw new Error('Canvas 2D indisponível para OCR.');

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({ canvas, canvasContext: context, viewport }).promise;
  return canvas;
}

function confiancaAceitavel(confidence: number) {
  return confidence >= LIMIAR_CONFIANCA_MEDIA;
}

async function reconhecerCanvas(
  canvas: HTMLCanvasElement,
  worker: import('tesseract.js').Worker,
  onProgress?: (progresso: OcrProgresso) => void,
  paginaAtual?: number,
  totalPaginas?: number,
) {
  onProgress?.({
    fase: 'ocr',
    paginaAtual,
    totalPaginas,
    mensagem: paginaAtual
      ? `OCR médico: página ${paginaAtual} de ${totalPaginas}…`
      : 'OCR médico em andamento…',
  });

  const resultado = await worker.recognize(canvas);
  const texto = limparTextoOcr(resultado.data.text || '');
  const confianca = resultado.data.confidence ?? 0;

  if (!texto) return '';
  if (texto.length >= 120) return texto;
  if (!confiancaAceitavel(confianca) && texto.length < 60) return '';
  return texto;
}

export async function ocrImagem(
  file: File,
  onProgress?: (progresso: OcrProgresso) => void,
): Promise<ResultadoOcr> {
  if (file.size > MAX_OCR_BYTES) {
    throw new Error('Arquivo muito grande para OCR no navegador (limite 22 MB).');
  }

  onProgress?.({ fase: 'preparando', mensagem: 'Preparando OCR da imagem…' });
  const worker = await obterWorkerOcr();
  const texto = await reconhecerCanvas(
    await imagemParaCanvas(file),
    worker,
    onProgress,
  );

  return { texto, paginasProcessadas: 1 };
}

async function imagemParaCanvas(file: File): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const imagem = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Não foi possível carregar a imagem para OCR.'));
      img.src = url;
    });

    const larguraMax = 2400;
    const escala = imagem.width > larguraMax ? larguraMax / imagem.width : 1;
    const canvas = document.createElement('canvas');
    canvas.width = Math.floor(imagem.width * escala);
    canvas.height = Math.floor(imagem.height * escala);
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D indisponível.');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(imagem, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function ocrPdfEscaneado(
  file: File,
  onProgress?: (progresso: OcrProgresso) => void,
): Promise<ResultadoOcr> {
  if (file.size > MAX_OCR_BYTES) {
    throw new Error('PDF muito grande para OCR no navegador (limite 22 MB).');
  }

  onProgress?.({ fase: 'preparando', mensagem: 'Abrindo PDF para OCR…' });

  const pdfjs = await obterPdfJs();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const documento = await pdfjs.getDocument({ data: bytes, useSystemFonts: true }).promise;
  const totalPaginas = Math.min(documento.numPages, MAX_PAGINAS_OCR);
  const worker = await obterWorkerOcr();
  const partes: string[] = [];

  for (let numero = 1; numero <= totalPaginas; numero += 1) {
    onProgress?.({
      fase: 'renderizando',
      paginaAtual: numero,
      totalPaginas,
      percentual: Math.round(((numero - 1) / totalPaginas) * 40),
      mensagem: `Renderizando página ${numero} de ${totalPaginas}…`,
    });

    const pagina = await documento.getPage(numero);
    const canvas = await renderizarPaginaPdf(pagina, ESCALA_RENDER);
    const textoPagina = await reconhecerCanvas(canvas, worker, onProgress, numero, totalPaginas);
    if (textoPagina) partes.push(textoPagina);
  }

  return {
    texto: limparTextoOcr(partes.join('\n\n')),
    paginasProcessadas: totalPaginas,
  };
}

/** Libera o worker Tesseract (opcional, ex.: ao desmontar app). */
export async function encerrarOcr() {
  if (workerOcr) {
    await workerOcr.terminate();
    workerOcr = null;
    workerOcrPromise = null;
  }
}
