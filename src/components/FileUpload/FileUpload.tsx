import { ACCEPT_EXAME_CLINICO, ROTULO_FORMATOS_EXAME } from '../../constants/examFileFormats';
import './FileUpload.css';

type PropsEnvioArquivo = {
  title?: string;
  accept?: string;
  onFileSelected?: (file: File) => void;
};

export function FileUpload({
  title = 'Arraste arquivos ou selecione do computador',
  accept = ACCEPT_EXAME_CLINICO,
  onFileSelected,
}: PropsEnvioArquivo) {
  return (
    <div className="envio-arquivo">
      <div className="envio-arquivo__icone">+</div>
      <strong>{title}</strong>
      <span>{ROTULO_FORMATOS_EXAME}</span>
      <input
        type="file"
        accept={accept}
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
