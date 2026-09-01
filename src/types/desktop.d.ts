type DesktopServiceState = 'stopped' | 'starting' | 'running' | 'pending' | 'ready' | 'degraded' | 'error';

type OncoNexoDesktopStatus = {
  database?: DesktopServiceState;
  migrations?: DesktopServiceState;
  ai?: DesktopServiceState;
  backend?: DesktopServiceState;
  frontend?: DesktopServiceState;
  message?: string;
  backendUrl?: string | null;
  model?: string;
  aiRequired?: boolean;
  dataPath?: string;
  backupPath?: string;
  offline?: boolean;
  externalDataTransfer?: boolean;
};

interface Window {
  onconexoDesktop?: {
    getStatus(): Promise<OncoNexoDesktopStatus>;
    createBackup(): Promise<{ canceled: boolean; path?: string }>;
    restoreBackup(): Promise<{ canceled: boolean }>;
    setupAi(): Promise<{ canceled: boolean; status?: unknown }>;
    openDataFolder(): Promise<string>;
    retryStartup(): Promise<unknown>;
    quit(): Promise<void>;
    onStatus(callback: (status: OncoNexoDesktopStatus) => void): () => void;
    onProgress(callback: (progress: unknown) => void): () => void;
    onStartupError(callback: (message: string) => void): () => void;
    onAiProgress(callback: (progress: { stage: string; percent: number }) => void): () => void;
  };
}
