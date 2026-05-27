import './FileUpload.css';

type PropsEnvioArquivo = {
  title?: string;
  onFileSelected?: (file: File) => void;
};

export function FileUpload({ title = 'Arraste arquivos ou selecione do computador', onFileSelected }: PropsEnvioArquivo) {
  return (
    <div className="envio-arquivo">
      <div className="envio-arquivo__icone">+</div>
      <strong>{title}</strong>
      <span>DICOM, PDF, JPG, PNG ou CSV</span>
      <input
        type="file"
        aria-label="Enviar arquivo"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFileSelected?.(file);
          event.currentTarget.value = '';
        }}
      />
    </div>
  );
}
