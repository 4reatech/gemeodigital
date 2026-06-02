import { useState } from 'react';

import type { ReactNode } from 'react';

import type { DocumentoPacienteApi } from '../../utils/api';

import { ehPdfExame, ehImagemExame } from '../../constants/examFileFormats';

import { resumoClinicoLimpo } from '../../utils/labReportParser';

import './ClinicalDocumentViewer.css';

type SecaoLaudoEstruturado = {
  codigo?: string;
  titulo?: string;
  texto?: string[];
  itens?: Array<{ rotulo?: string; valor?: string; status?: string }>;
};

type PropsVisualizador = {
  fileName: string;
  mimeType: string;
  sizeBytes?: number;
  previewUrl?: string;
  contentBase64?: string;
  extractedText?: string | null;
  clinicalSummary?: string | null;
  structuredData?: Record<string, unknown> | null;
  biomarkers?: Array<Record<string, unknown>> | null;
  processingStatus?: string | null;
  children?: ReactNode;
};

function dataUrlFromBase64(mimeType: string, contentBase64: string) {
  const cleanBase64 = contentBase64.replace(/^data:[^,]+,/, '').replace(/\s/g, '');
  return `data:${mimeType};base64,${cleanBase64}`;
}

function mimeFromFileName(fileName: string, fallback = 'application/octet-stream') {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  if (ext === 'pdf') return 'application/pdf';
  if (['jpg', 'jpeg'].includes(ext)) return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'bmp') return 'image/bmp';
  if (['tif', 'tiff'].includes(ext)) return 'image/tiff';
  return fallback;
}

function normalizedMime(fileName: string, mimeType?: string | null) {
  const mime = String(mimeType || '').trim();
  const inferred = mimeFromFileName(fileName, mime || 'application/octet-stream');
  if (!mime || mime === 'application/octet-stream' || (!mime.startsWith('image/') && inferred.startsWith('image/'))) {
    return inferred;
  }
  return mime;
}

function linhaMetadado(rotulo: string, valor?: string | null) {
  if (!valor) return null;
  return (
    <div className="visualizador-clinico-duplo__meta-linha">
      <span>{rotulo}</span>
      <strong>{valor}</strong>
    </div>
  );
}

function classeStatusValor(item: Record<string, unknown>) {
  const status = String(item.status || item.reference_status || '').toUpperCase();
  if (status === 'ABAIXO') return 'visualizador-clinico-duplo__valor--abaixo';
  if (status === 'ACIMA') return 'visualizador-clinico-duplo__valor--acima';
  return '';
}

function secoesLaudo(structuredData?: Record<string, unknown> | null): SecaoLaudoEstruturado[] {
  const secoes = structuredData?.laudo_estruturado;
  return Array.isArray(secoes) ? secoes as SecaoLaudoEstruturado[] : [];
}

function classeStatusLaudo(status?: string) {
  const valor = String(status || 'neutro').toLowerCase();
  if (valor === 'critico') return 'critico';
  if (['abaixo', 'acima', 'atencao', 'monitoramento', 'risco-biologico'].includes(valor)) return 'atencao';
  if (valor === 'normal' || valor === 'estavel') return 'estavel';
  return 'neutro';
}

export function ClinicalDocumentViewer({
  fileName,
  mimeType,
  sizeBytes,
  previewUrl,
  contentBase64,
  extractedText,
  clinicalSummary,
  structuredData,
  biomarkers,
  processingStatus,
  children,
}: PropsVisualizador) {
  const [zoomAberto, setZoomAberto] = useState(false);
  const [zoom, setZoom] = useState(1);

  const mime = normalizedMime(fileName, mimeType);
  const fileLike = { name: fileName, type: mime } as File;
  const url = previewUrl || (contentBase64 ? dataUrlFromBase64(mime, contentBase64) : '');
  const meta = (structuredData?.metadados_laudo as Record<string, string> | undefined) || {};
  const laudoEstruturado = secoesLaudo(structuredData);

  const tipoExame =
    (structuredData?.tipo_exame as string) ||
    (structuredData?.tipoExame as string) ||
    meta.tipoExame ||
    '';

  const resumoExibicao = resumoClinicoLimpo(clinicalSummary, tipoExame);

  const mostraPdf = url && (mime === 'application/pdf' || ehPdfExame(fileLike));
  const mostraImagem = url && (mime.startsWith('image/') || ehImagemExame(fileLike));

  return (
    <div className="visualizador-clinico-duplo">
      <div className="visualizador-clinico-duplo__arquivo">
        <header>
          <strong>Arquivo original</strong>
          <div className="visualizador-clinico-duplo__arquivo-acoes">
            <span className="visualizador-clinico-duplo__nome-arquivo">{fileName}</span>
            {url ? (
              <a href={url} download={fileName} className="visualizador-clinico-duplo__baixar">
                Baixar
              </a>
            ) : null}
          </div>
        </header>
        <div className="visualizador-clinico-duplo__viewport">
          {mostraImagem ? (
            <button
              type="button"
              className="visualizador-clinico-duplo__imagem-btn"
              onClick={() => setZoomAberto(true)}
              aria-label="Ampliar imagem do exame"
              title="Clique para ampliar"
            >
              <img src={url} alt={fileName} className="visualizador-clinico-duplo__imagem" />
            </button>
          ) : null}
          {mostraPdf ? <iframe title={fileName} src={url} className="visualizador-clinico-duplo__pdf" /> : null}
          {!mostraImagem && !mostraPdf && url ? (
            <p className="opaco">
              Pré-visualização não disponível para este formato. O arquivo foi armazenado ({Math.round((sizeBytes || 0) / 1024)} KB).
            </p>
          ) : null}
          {!url ? <p className="opaco">Nenhum arquivo para exibir.</p> : null}
        </div>
      </div>

      <div className="visualizador-clinico-duplo__metadados">
        <header>
          <strong>Dados do exame</strong>
          {processingStatus ? <span className={`status-${processingStatus}`}>{processingStatus}</span> : null}
        </header>

        <div className="visualizador-clinico-duplo__meta-grid">
          {linhaMetadado('Tipo de exame', tipoExame)}
          {linhaMetadado('Laboratório', (structuredData?.laboratorio as string) || meta.laboratorio)}
          {linhaMetadado('Data da coleta', (structuredData?.data_coleta as string) || meta.dataColeta)}
          {linhaMetadado('Data do resultado', (structuredData?.data_resultado as string) || meta.dataResultado)}
          {linhaMetadado('Médico responsável', (structuredData?.medico_responsavel as string) || meta.medico)}
          {linhaMetadado('CRM', (structuredData?.crm as string) || meta.crm)}
          {linhaMetadado('Convênio', (structuredData?.convenio as string) || meta.convenio)}
        </div>

        {resumoExibicao ? <p className="visualizador-clinico-duplo__resumo">{resumoExibicao}</p> : null}

        {laudoEstruturado.length ? (
          <div className="visualizador-clinico-duplo__laudo">
            {laudoEstruturado.map((secao, index) => (
              <section key={`${secao.codigo || secao.titulo || 'secao'}-${index}`} className="visualizador-clinico-duplo__laudo-secao">
                <h4>{secao.titulo || 'Seção do laudo'}</h4>
                {secao.texto?.map((linha, linhaIndex) => (
                  <p key={`${secao.codigo || index}-texto-${linhaIndex}`}>{linha}</p>
                ))}
                {secao.itens?.length ? (
                  <div className="visualizador-clinico-duplo__laudo-itens">
                    {secao.itens.map((item, itemIndex) => (
                      <div key={`${secao.codigo || index}-item-${itemIndex}`} className={`visualizador-clinico-duplo__laudo-item status-${classeStatusLaudo(item.status)}`}>
                        <span>{item.rotulo || 'Item'}</span>
                        <strong>{item.valor || '-'}</strong>
                      </div>
                    ))}
                  </div>
                ) : null}
              </section>
            ))}
          </div>
        ) : null}

        {biomarkers && biomarkers.length > 0 ? (
          <div className="visualizador-clinico-duplo__tabela-bio">
            <div className="visualizador-clinico-duplo__tabela-cabecalho">
              <span>Biomarcador</span>
              <span>Valor</span>
              <span>Referência</span>
            </div>
            {biomarkers.map((item, index) => (
              <div
                key={`${String(item.nome || item.name)}-${index}`}
                className="visualizador-clinico-duplo__tabela-linha"
              >
                <span>{String(item.nome || item.name)}</span>
                <strong className={classeStatusValor(item)}>
                  {String(item.valor ?? item.value ?? '')}
                  {(item.unidade || item.unit) ? ` ${String(item.unidade || item.unit)}` : ''}
                </strong>
                <small>{String(item.referencia || item.reference || '—')}</small>
              </div>
            ))}
          </div>
        ) : null}

        {children}

        {extractedText ? (
          <details className="visualizador-clinico-duplo__texto-extraido">
            <summary>Texto extraído (OCR)</summary>
            <pre>{extractedText}</pre>
          </details>
        ) : null}
      </div>

      {zoomAberto && mostraImagem ? (
        <div className="visualizador-clinico-duplo__modal" role="dialog" aria-modal="true" aria-label="Zoom do exame">
          <div className="visualizador-clinico-duplo__modal-barra">
            <button type="button" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>−</button>
            <span>{Math.round(zoom * 100)}%</span>
            <button type="button" onClick={() => setZoom((z) => Math.min(4, z + 0.25))}>+</button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setZoomAberto(false);
              }}
            >
              Fechar
            </button>
          </div>
          <div className="visualizador-clinico-duplo__modal-corpo" onClick={() => setZoomAberto(false)}>
            <img
              src={url}
              alt={fileName}
              style={{ transform: `scale(${zoom})` }}
              draggable={false}
              onClick={(event) => event.stopPropagation()}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function ClinicalDocumentViewerFromApi({ documento, children }: { documento: DocumentoPacienteApi; children?: ReactNode }) {
  return (
    <ClinicalDocumentViewer
      fileName={documento.file_name}
      mimeType={documento.mime_type}
      sizeBytes={documento.size_bytes}
      contentBase64={documento.content_base64}
      extractedText={documento.extracted_text}
      clinicalSummary={documento.clinical_summary}
      structuredData={documento.structured_data}
      biomarkers={documento.extracted_biomarkers}
      processingStatus={documento.processing_status}
    >
      {children}
    </ClinicalDocumentViewer>
  );
}
