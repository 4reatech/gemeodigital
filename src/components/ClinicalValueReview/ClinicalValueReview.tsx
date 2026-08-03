import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { Button } from '../Button/Button';
import { ehImagemExame, ehPdfExame } from '../../constants/examFileFormats';
import {
  itemRequerAtencao,
  itemTemBloqueioClinico,
  type ItemRevisaoClinica,
  type OrigemValorClinico,
} from '../../utils/clinicalReview';
import './ClinicalValueReview.css';

type PreviewDocumento = {
  fileName: string;
  mimeType: string;
  previewUrl?: string;
  contentBase64?: string;
  sizeBytes?: number;
};

type ClinicalValueReviewProps = {
  title: string;
  description?: string;
  items: ItemRevisaoClinica[];
  originalText?: string;
  documentPreview?: PreviewDocumento;
  confirmLabel?: string;
  onCancel?: () => void;
  onConfirm: (items: ItemRevisaoClinica[]) => Promise<void> | void;
};

const origemRotulo: Record<OrigemValorClinico, string> = {
  ia_sem_alteracao: 'IA confirmada sem alteração',
  corrigido_manual: 'Corrigido manualmente',
  digitado_manual: 'Digitado manualmente',
};

function mudouValor(item: ItemRevisaoClinica, campo: keyof ItemRevisaoClinica, valor: string) {
  if (campo !== 'valorConfirmado') return item.origem;
  return valor.trim() === item.valorOriginal.trim() ? item.origem : 'corrigido_manual';
}

function metadadosRevisao(item: ItemRevisaoClinica) {
  const extended = item as ItemRevisaoClinica & {
    confianca?: number | string;
    confidence?: number | string;
    ocrConfidence?: number | string;
  };
  const confidence = extended.confianca ?? extended.confidence ?? extended.ocrConfidence;
  const valorConfirmado = String(item.valorConfirmado || '').trim();
  return {
    status: valorConfirmado ? (item.origem === 'corrigido_manual' ? 'Editado' : 'Confirmado') : 'Ignorado',
    confianca: confidence != null && confidence !== ''
      ? typeof confidence === 'number'
        ? `${Math.round(confidence * (confidence <= 1 ? 100 : 1))}%`
        : String(confidence)
      : item.origem === 'digitado_manual'
        ? 'Manual'
        : 'Não informada',
    pagina: item.pagina ? `Página ${item.pagina}` : 'Página não informada',
  };
}

function urlDocumento(preview?: PreviewDocumento) {
  if (!preview) return '';
  if (preview.previewUrl) return preview.previewUrl;
  if (preview.contentBase64) return `data:${preview.mimeType};base64,${preview.contentBase64}`;
  return '';
}

function termoBuscaPdf(trecho?: string) {
  return String(trecho || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90);
}

function urlPdfComBusca(url: string, trecho?: string) {
  const termo = termoBuscaPdf(trecho);
  if (!termo) return url;
  return `${url.split('#')[0]}#search=${encodeURIComponent(termo)}`;
}

function normalizarMarcacao(valor: string) {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();
}

function termosDoItem(item?: ItemRevisaoClinica) {
  if (!item) return [];
  const nome = normalizarMarcacao(item.nome);
  const valor = normalizarMarcacao(item.valorConfirmado || item.valorOriginal).replace(/\./g, '');
  const trecho = normalizarMarcacao(item.trechoOriginal).slice(0, 80);
  return [nome, valor, trecho].filter((termo) => termo.length >= 2);
}

function linhasDaPagina(texto: string, pagina = 1) {
  const linhas: string[] = [];
  let paginaAtual = 1;
  texto.split(/\n|(?<=\.)\s+/).forEach((linhaBruta) => {
    const linha = linhaBruta.trim();
    if (!linha) return;
    const marcador = linha.match(/^\[\[PAGINA\s+(\d+)\]\]$/i);
    if (marcador) {
      paginaAtual = Number(marcador[1]) || paginaAtual;
      return;
    }
    if (paginaAtual === pagina) linhas.push(linha);
  });
  return linhas;
}

function posicaoEstimadaItem(item: ItemRevisaoClinica | undefined, originalText = '') {
  const pagina = Math.max(1, Number(item?.pagina || 1));
  const linhas = linhasDaPagina(originalText, pagina);
  const total = Math.max(linhas.length, 8);
  const indice = Math.min(Math.max(Number(item?.indiceLinha || 0), 0), total - 1);
  return Math.min(84, Math.max(12, ((indice + 1) / (total + 1)) * 100));
}

type MarcacaoPagina = { x: number; y: number; width: number; height: number; fallback?: boolean };

function marcacaoFallback(largura: number, altura: number, item?: ItemRevisaoClinica, originalText = ''): MarcacaoPagina {
  const y = (posicaoEstimadaItem(item, originalText) / 100) * altura;
  return {
    x: Math.max(18, largura * 0.08),
    y: Math.max(18, Math.min(altura - 76, y - 28)),
    width: Math.max(160, largura * 0.84),
    height: 58,
    fallback: true,
  };
}

function PdfPaginaMarcada({ url, item, originalText }: { url: string; item?: ItemRevisaoClinica; originalText?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [marcacoes, setMarcacoes] = useState<MarcacaoPagina[]>([]);
  const [paginaInfo, setPaginaInfo] = useState({ atual: Math.max(1, Number(item?.pagina || 1)), total: 1 });
  const [erro, setErro] = useState('');

  useEffect(() => {
    let cancelado = false;

    async function renderizar() {
      if (!url || !canvasRef.current) return;
      try {
        setErro('');
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).href;
        const bytes = new Uint8Array(await (await fetch(url.split('#')[0])).arrayBuffer());
        const documento = await pdfjs.getDocument({ data: bytes, useSystemFonts: true }).promise;
        const pagina = Math.min(Math.max(Number(item?.pagina || 1), 1), documento.numPages);
        const page = await documento.getPage(pagina);
        const viewport = page.getViewport({ scale: 1.45 });
        const canvas = canvasRef.current;
        if (!canvas || cancelado) return;

        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const context = canvas.getContext('2d', { alpha: false });
        if (!context) throw new Error('Canvas indisponivel para renderizar o PDF.');
        await page.render({ canvas, canvasContext: context, viewport }).promise;

        const termos = termosDoItem(item);
        const content = await page.getTextContent();
        const encontradas: MarcacaoPagina[] = [];
        for (const raw of content.items as Array<Record<string, unknown>>) {
          const texto = normalizarMarcacao(String(raw.str || ''));
          if (!texto || !termos.some((termo) => texto.includes(termo) || termo.includes(texto))) continue;
          const transform = Array.isArray(raw.transform) ? raw.transform as number[] : [];
          const [x, y] = viewport.convertToViewportPoint(Number(transform[4] || 0), Number(transform[5] || 0));
          const alturaFonte = Math.max(Math.abs(Number(transform[3] || 10)) * 1.45, 14);
          encontradas.push({
            x: Math.max(0, x - 4),
            y: Math.max(0, y - alturaFonte - 5),
            width: Math.max(90, Number(raw.width || 80) * 1.45 + 10),
            height: alturaFonte + 10,
          });
        }

        if (!cancelado) {
          setPaginaInfo({ atual: pagina, total: documento.numPages });
          setMarcacoes(encontradas.length ? encontradas.slice(0, 5) : [marcacaoFallback(canvas.width, canvas.height, item, originalText)]);
        }
      } catch (error) {
        if (!cancelado) {
          setErro(error instanceof Error ? error.message : 'Não foi possível marcar o PDF.');
          setMarcacoes([]);
        }
      }
    }

    renderizar();
    return () => { cancelado = true; };
  }, [url, item?.id, item?.pagina, item?.trechoOriginal, originalText]);

  return (
    <div className="revisao-clinica__pdf-marcado">
      <div className="revisao-clinica__pagina-info">Página {paginaInfo.atual} de {paginaInfo.total}</div>
      <div className="revisao-clinica__pagina-canvas">
        <canvas ref={canvasRef} />
        {marcacoes.map((marcacao, index) => (
          <div
            key={`${marcacao.x}-${marcacao.y}-${index}`}
            className={`revisao-clinica__marcacao ${marcacao.fallback ? 'revisao-clinica__marcacao--estimada' : ''}`}
            style={{
              left: marcacao.x,
              top: marcacao.y,
              width: marcacao.width,
              height: marcacao.height,
            }}
          />
        ))}
      </div>
      {erro ? <p className="revisao-clinica__pdf-erro">{erro}</p> : null}
    </div>
  );
}

function ImagemMarcada({ url, alt, item, originalText }: { url: string; alt: string; item?: ItemRevisaoClinica; originalText?: string }) {
  const top = posicaoEstimadaItem(item, originalText);
  return (
    <div className="revisao-clinica__imagem-marcada">
      <img src={url} alt={alt} />
      <div className="revisao-clinica__marcacao-imagem" style={{ top: `${top}%` }}>
        <span>{item?.nome || 'Trecho selecionado'}</span>
      </div>
    </div>
  );
}

function PainelDocumento({
  preview,
  originalText,
  trechoAtivo,
  nomeAtivo,
  itemAtivo,
  containerRef,
}: {
  preview?: PreviewDocumento;
  originalText?: string;
  trechoAtivo?: string;
  nomeAtivo?: string;
  itemAtivo?: ItemRevisaoClinica;
  containerRef: RefObject<HTMLElement | null>;
}) {
  const url = urlDocumento(preview);
  const fileLike = preview ? ({ name: preview.fileName, type: preview.mimeType } as File) : null;
  const mostraImagem = Boolean(url && fileLike && (preview?.mimeType.startsWith('image/') || ehImagemExame(fileLike)));
  const mostraPdf = Boolean(url && fileLike && (preview?.mimeType === 'application/pdf' || ehPdfExame(fileLike)));
  const pdfUrl = mostraPdf ? urlPdfComBusca(url, trechoAtivo) : url;

  return (
    <aside ref={containerRef} className="revisao-clinica__documento" aria-label="Arquivo original para conferência">
      <header>
        <strong>Arquivo original</strong>
        <span>{preview?.fileName || 'Entrada manual'}</span>
      </header>
      <div className="revisao-clinica__viewport">
        {mostraImagem ? <ImagemMarcada url={url} alt={preview?.fileName || 'Arquivo original'} item={itemAtivo} originalText={originalText} /> : null}
        {mostraPdf ? <PdfPaginaMarcada url={pdfUrl} item={itemAtivo} originalText={originalText} /> : null}
        {!mostraImagem && !mostraPdf && originalText ? <pre>{originalText}</pre> : null}
        {!mostraImagem && !mostraPdf && !originalText ? (
          <p className="opaco">Pré-visualização indisponível para este formato. Confira pelo trecho original de cada campo.</p>
        ) : null}
        {trechoAtivo ? (
          <div className="revisao-clinica__trecho-ativo" aria-live="polite">
            <span>Trecho selecionado{nomeAtivo ? ` - ${nomeAtivo}` : ''}</span>
            <p>{trechoAtivo}</p>
          </div>
        ) : null}
      </div>
      {preview?.sizeBytes ? <small>{Math.round(preview.sizeBytes / 1024)} KB</small> : null}
    </aside>
  );
}

export function ClinicalValueReview({
  title,
  description,
  items,
  originalText,
  documentPreview,
  confirmLabel = 'Confirmar valores revisados',
  onCancel,
  onConfirm,
}: ClinicalValueReviewProps) {
  const [linhas, setLinhas] = useState(items);
  const [itemAtivoId, setItemAtivoId] = useState(items[0]?.id || '');
  const [confirmando, setConfirmando] = useState(false);
  const [feedback, setFeedback] = useState('');
  const documentoRef = useRef<HTMLElement>(null);
  const bloqueios = useMemo(() => linhas.map(itemTemBloqueioClinico).filter(Boolean), [linhas]);
  const itemAtivo = linhas.find((item) => item.id === itemAtivoId) || linhas[0];

  function atualizar(id: string, campo: keyof ItemRevisaoClinica, valor: string) {
    setFeedback('');
    setLinhas((atuais) => atuais.map((item) => item.id === id ? {
      ...item,
      [campo]: valor,
      origem: mudouValor(item, campo, valor),
    } : item));
  }

  function atualizarOrigem(id: string, origem: OrigemValorClinico) {
    setFeedback('');
    setLinhas((atuais) => atuais.map((item) => item.id === id ? { ...item, origem } : item));
  }

  function confirmarItem(id: string) {
    setFeedback('');
    setLinhas((atuais) => atuais.map((item) => item.id === id ? {
      ...item,
      valorConfirmado: item.valorConfirmado || item.valorOriginal,
      origem: item.origem === 'digitado_manual' ? item.origem : 'ia_sem_alteracao',
    } : item));
  }

  function ignorarItem(id: string) {
    setFeedback('');
    setLinhas((atuais) => atuais.map((item) => item.id === id ? { ...item, valorConfirmado: '' } : item));
  }

  function mostrarTrecho(item: ItemRevisaoClinica) {
    setItemAtivoId(item.id);
    setFeedback('');
    window.setTimeout(() => {
      documentoRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 0);
  }

  const preenchidos = linhas.filter((item) => String(item.valorConfirmado).trim());
  const podeConfirmar = preenchidos.length > 0 && bloqueios.length === 0;
  const motivoConfirmacao = !preenchidos.length
    ? 'Preencha ao menos um valor confirmado antes de salvar.'
    : bloqueios.length
      ? `Resolva ${bloqueios.length} pendência(s) clínica(s) antes de salvar.`
      : '';

  async function confirmarValores() {
    if (confirmando) return;
    if (!podeConfirmar) {
      setFeedback(motivoConfirmacao);
      return;
    }
    setConfirmando(true);
    setFeedback('');
    try {
      await onConfirm(linhas);
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : 'Não foi possível salvar os valores revisados.');
    } finally {
      setConfirmando(false);
    }
  }

  return (
    <section className="revisao-clinica revisao-clinica--com-documento" aria-label="Revisão clínica dos valores extraídos">
      <PainelDocumento
        preview={documentPreview}
        originalText={originalText}
        trechoAtivo={itemAtivo?.trechoOriginal}
        nomeAtivo={itemAtivo?.nome}
        itemAtivo={itemAtivo}
        containerRef={documentoRef}
      />

      <div className="revisao-clinica__painel">
        <header className="revisao-clinica__cabecalho">
          <div>
            <h2>{title}</h2>
            {description ? <p>{description}</p> : null}
          </div>
          <span>{preenchidos.length} valor(es) para salvar</span>
        </header>

        <div className="revisao-clinica__alerta">
          Revise cada valor comparando com o trecho do documento. O sistema só salva após esta confirmação.
        </div>

        <div className="revisao-clinica__lista">
          {linhas.map((item) => {
            const atencao = itemRequerAtencao(item);
            const bloqueio = itemTemBloqueioClinico(item);
            const metadados = metadadosRevisao(item);

            return (
              <article key={item.id} className={`revisao-campo ${atencao ? 'revisao-campo--atencao' : ''} ${bloqueio ? 'revisao-campo--bloqueio' : ''} ${itemAtivo?.id === item.id ? 'revisao-campo--selecionado' : ''}`}>
                <div className="revisao-campo__topo">
                  <div>
                    <strong>{item.nome}</strong>
                    <span>{item.exame_nome || item.secao_categoria || 'Dado clínico'}</span>
                  </div>
                  {atencao ? <em>Fora da faixa esperada</em> : <small>Sem alerta de faixa</small>}
                </div>

                <div className="revisao-campo__metadados" aria-label="Status de revisão do valor">
                  <span>Status: <strong>{metadados.status}</strong></span>
                  <span>Confiança: <strong>{metadados.confianca}</strong></span>
                  <span>Origem: <strong>{origemRotulo[item.origem]}</strong></span>
                  <span>{metadados.pagina}</span>
                  <div className="revisao-campo__atalhos">
                    <button type="button" onClick={() => confirmarItem(item.id)}>Confirmado</button>
                    <button type="button" onClick={() => ignorarItem(item.id)}>Ignorado</button>
                    <button type="button" onClick={() => mostrarTrecho(item)}>Editar com trecho</button>
                  </div>
                </div>

                <div className="revisao-campo__grid">
                  <label>
                    Valor lido
                    <input value={item.valorOriginal} readOnly />
                  </label>
                  <label>
                    Valor confirmado
                    <input value={item.valorConfirmado} onChange={(event) => atualizar(item.id, 'valorConfirmado', event.target.value)} />
                  </label>
                  <label>
                    Unidade
                    <input value={item.unidade} onChange={(event) => atualizar(item.id, 'unidade', event.target.value)} />
                  </label>
                  <label>
                    Referência do laboratório
                    <input value={item.referencia} onChange={(event) => atualizar(item.id, 'referencia', event.target.value)} />
                  </label>
                </div>

                <div className="revisao-campo__origem">
                  <label>
                    Origem registrada
                    <select value={item.origem} onChange={(event) => atualizarOrigem(item.id, event.target.value as OrigemValorClinico)}>
                      {Object.entries(origemRotulo).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>
                  <label>
                    Tipo do valor
                    <select value={item.tipoValor || 'absoluto'} onChange={(event) => atualizar(item.id, 'tipoValor', event.target.value)}>
                      <option value="absoluto">Absoluto</option>
                      <option value="percentual">Percentual</option>
                      <option value="texto">Texto / qualitativo</option>
                    </select>
                  </label>
                </div>

                <div className="revisao-campo__trecho">
                  <div className="revisao-campo__trecho-topo">
                    <span>Trecho original</span>
                    <button type="button" onClick={() => mostrarTrecho(item)}>
                      {itemAtivo?.id === item.id ? 'Trecho em foco' : 'Mostrar no documento'}
                    </button>
                  </div>
                  <p>{item.trechoOriginal}</p>
                </div>
                {bloqueio ? <p className="revisao-campo__bloqueio">{bloqueio}</p> : null}
              </article>
            );
          })}
        </div>

        {originalText ? (
          <details className="revisao-clinica__texto">
            <summary>Ver texto extraído completo</summary>
            <pre>{originalText}</pre>
          </details>
        ) : null}

        <footer className="revisao-clinica__acoes">
          {(feedback || motivoConfirmacao) ? <p className="revisao-clinica__feedback">{feedback || motivoConfirmacao}</p> : null}
          {onCancel ? <Button type="button" variant="fantasma" onClick={onCancel}>Cancelar</Button> : null}
          <Button type="button" disabled={confirmando} onClick={confirmarValores}>
            {confirmando ? 'Salvando...' : confirmLabel}
          </Button>
        </footer>
      </div>
    </section>
  );
}
