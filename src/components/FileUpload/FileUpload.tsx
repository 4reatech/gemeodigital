import './FileUpload.css';

/* Propriedades do componente EnvioArquivo */
type PropsEnvioArquivo = {
  title?: string;
};

/* Área de envio de arquivo — aceita arraste ou clique para selecionar */
export function FileUpload({ title = 'Arraste arquivos ou selecione do computador' }: PropsEnvioArquivo) {
  return (
    <div className="envio-arquivo">
      {/* Ícone de adição centralizado */}
      <div className="envio-arquivo__icone">+</div>
      <strong>{title}</strong>
      {/* Formatos aceitos */}
      <span>DICOM, PDF, JPG, PNG ou CSV</span>
      {/* Input invisível que cobre toda a área para capturar cliques e arquivos */}
      <input type="file" aria-label="Enviar arquivo" />
    </div>
  );
}
