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
  aiConfigured?: boolean;
  aiEnabled?: boolean;
  aiMessage?: string;
  dataPath?: string;
  backupPath?: string;
  offline?: boolean;
  externalDataTransfer?: boolean;
  remote?: boolean;
  dataLocation?: string;
  backupManaged?: boolean;
};

interface Window {
  onconexoDesktop?: {
    getStatus(): Promise<OncoNexoDesktopStatus>;
    createBackup(): Promise<{ canceled: boolean; path?: string }>;
    restoreBackup(): Promise<{ canceled: boolean }>;
    setupAi(): Promise<{ canceled: boolean; status?: unknown }>;
    saveAi(settings: { apiKey: string; enabled: boolean }): Promise<OncoNexoDesktopStatus>;
    configureInitialAi(settings: { apiKey: string }): Promise<{ ok: boolean; status: OncoNexoDesktopStatus }>;
    finishInitialAi(mode: 'online' | 'limited'): Promise<{ ok: boolean }>;
    openDataFolder(): Promise<string>;
    retryStartup(): Promise<unknown>;
    quit(): Promise<void>;
    onStatus(callback: (status: OncoNexoDesktopStatus) => void): () => void;
    onProgress(callback: (progress: unknown) => void): () => void;
    onStartupError(callback: (message: string) => void): () => void;
    onAiProgress(callback: (progress: { stage: string; percent: number }) => void): () => void;
    onAiSetupRequired(callback: (status: { configured: boolean; enabled: boolean; model: string }) => void): () => void;
    onFinishingStartup(callback: (status: { message: string }) => void): () => void;
  };
}
