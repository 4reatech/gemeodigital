import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const PDF_WIDTH_PX = 794;
const PDF_HEIGHT_PX = 1123;
const MARGEM_SEGURANCA = 40;

export async function exportarRelatorioParaPDF(
  ref: React.RefObject<HTMLDivElement | null>,
  nomePaciente: string
) {
  const elemento = ref.current;
  if (!elemento) return false;

  const canvas = await html2canvas(elemento, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false,
    windowWidth: PDF_WIDTH_PX,
    height: elemento.scrollHeight,
    width: PDF_WIDTH_PX,
  });

  const secoes = Array.from(
    elemento.querySelectorAll<HTMLElement>('[data-pdf-section]')
  );

  const escala = canvas.width / PDF_WIDTH_PX;

  const fundosDasSecoes: number[] = secoes.map((secao) => {
    const rect = secao.getBoundingClientRect();
    const rootRect = elemento.getBoundingClientRect();
    const fundoRelativo = rect.bottom - rootRect.top;
    return Math.floor(fundoRelativo * escala);
  });

  const alturaPaginaCanvas = PDF_HEIGHT_PX * escala;
  const alturaTotal = canvas.height;

  const quebras: number[] = [0];

  let proximaQuebra = alturaPaginaCanvas;

  while (proximaQuebra < alturaTotal) {
    const margemCanvas = MARGEM_SEGURANCA * escala;
    const fundoAnterior = fundosDasSecoes
      .filter((fundo) => fundo <= proximaQuebra - margemCanvas)
      .pop();

    if (fundoAnterior !== undefined) {
      quebras.push(fundoAnterior + 1);
      proximaQuebra = fundoAnterior + 1 + alturaPaginaCanvas;
    } else {
      quebras.push(Math.floor(proximaQuebra));
      proximaQuebra += alturaPaginaCanvas;
    }
  }

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'px',
    format: [PDF_WIDTH_PX, PDF_HEIGHT_PX],
  });

  for (let i = 0; i < quebras.length; i++) {
    if (i > 0) pdf.addPage();

    const inicioY = quebras[i];
    const fimY = i + 1 < quebras.length ? quebras[i + 1] : alturaTotal;
    const alturaFatia = fimY - inicioY;

    const canvasFatia = document.createElement('canvas');
    canvasFatia.width = canvas.width;
    canvasFatia.height = alturaFatia;

    const ctx = canvasFatia.getContext('2d');
    if (!ctx) continue;

    ctx.drawImage(
      canvas,
      0, inicioY,
      canvas.width, alturaFatia,
      0, 0,
      canvas.width, alturaFatia
    );

    const imgFatia = canvasFatia.toDataURL('image/png');
    const alturaRenderizada = (alturaFatia / escala);

    pdf.addImage(imgFatia, 'PNG', 0, 0, PDF_WIDTH_PX, alturaRenderizada);
    pdf.setFillColor(255, 255, 255);
    pdf.rect(0, PDF_HEIGHT_PX - 24, PDF_WIDTH_PX, 24, 'F');
    pdf.setFontSize(9);
    pdf.setTextColor(100, 100, 100);
    pdf.text(`Página ${i + 1} de ${quebras.length}`, PDF_WIDTH_PX - 48, PDF_HEIGHT_PX - 9, { align: 'right' });
  }

  const data = new Date().toLocaleDateString('pt-BR').replace(/\//g, '-');
  const nome = nomePaciente
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '_')
    .toLowerCase();

  pdf.save(`onconexo_relatorio_${nome}_${data}.pdf`);
  return true;
}
