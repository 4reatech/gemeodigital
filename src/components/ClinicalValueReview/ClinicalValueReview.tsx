import { useMemo, useState } from 'react';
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
  onConfirm: (items: ItemRevisaoClinica[]) => void;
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

function urlDocumento(preview?: PreviewDocumento) {
  if (!preview) return '';
  if (preview.previewUrl) return preview.previewUrl;
  if (preview.contentBase64) return `data:${preview.mimeType};base64,${preview.contentBase64}`;
  return '';
}

function PainelDocumento({ preview, originalText }: { preview?: PreviewDocumento; originalText?: string }) {
  const url = urlDocumento(preview);
  const fileLike = preview ? ({ name: preview.fileName, type: preview.mimeType } as File) : null;
  const mostraImagem = Boolean(url && fileLike && (preview?.mimeType.startsWith('image/') || ehImagemExame(fileLike)));
  const mostraPdf = Boolean(url && fileLike && (preview?.mimeType === 'application/pdf' || ehPdfExame(fileLike)));

  return (
    <aside className="revisao-clinica__documento" aria-label="Arquivo original para conferência">
      <header>
        <strong>Arquivo original</strong>
        <span>{preview?.fileName || 'Entrada manual'}</span>
      </header>
      <div className="revisao-clinica__viewport">
        {mostraImagem ? <img src={url} alt={preview?.fileName || 'Arquivo original'} /> : null}
        {mostraPdf ? <iframe title={preview?.fileName || 'Arquivo original'} src={url} /> : null}
        {!mostraImagem && !mostraPdf && originalText ? <pre>{originalText}</pre> : null}
        {!mostraImagem && !mostraPdf && !originalText ? (
          <p className="opaco">Pré-visualização indisponível para este formato. Confira pelo trecho original de cada campo.</p>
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
  const bloqueios = useMemo(() => linhas.map(itemTemBloqueioClinico).filter(Boolean), [linhas]);

  function atualizar(id: string, campo: keyof ItemRevisaoClinica, valor: string) {
    setLinhas((atuais) => atuais.map((item) => item.id === id ? {
      ...item,
      [campo]: valor,
      origem: mudouValor(item, campo, valor),
    } : item));
  }

  function atualizarOrigem(id: string, origem: OrigemValorClinico) {
    setLinhas((atuais) => atuais.map((item) => item.id === id ? { ...item, origem } : item));
  }

  const preenchidos = linhas.filter((item) => String(item.valorConfirmado).trim());
  const podeConfirmar = preenchidos.length > 0 && bloqueios.length === 0;

  return (
    <section className="revisao-clinica revisao-clinica--com-documento" aria-label="Revisão clínica dos valores extraídos">
      <PainelDocumento preview={documentPreview} originalText={originalText} />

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

            return (
              <article key={item.id} className={`revisao-campo ${atencao ? 'revisao-campo--atencao' : ''} ${bloqueio ? 'revisao-campo--bloqueio' : ''}`}>
                <div className="revisao-campo__topo">
                  <div>
                    <strong>{item.nome}</strong>
                    <span>{item.exame_nome || item.secao_categoria || 'Dado clínico'}</span>
                  </div>
                  {atencao ? <em>Fora da faixa esperada</em> : <small>Sem alerta de faixa</small>}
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
                  <span>Trecho original</span>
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
          {onCancel ? <Button type="button" variant="fantasma" onClick={onCancel}>Cancelar</Button> : null}
          <Button type="button" disabled={!podeConfirmar} onClick={() => onConfirm(linhas)}>
            {confirmLabel}
          </Button>
        </footer>
      </div>
    </section>
  );
}
