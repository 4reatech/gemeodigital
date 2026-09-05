const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('onconexoDesktop', {
  getStatus: () => ipcRenderer.invoke('desktop:get-status'),
  createBackup: () => ipcRenderer.invoke('desktop:create-backup'),
  restoreBackup: () => ipcRenderer.invoke('desktop:restore-backup'),
  setupAi: () => ipcRenderer.invoke('desktop:setup-ai'),
  saveAi: (settings) => ipcRenderer.invoke('desktop:save-ai', settings),
  configureInitialAi: (settings) => ipcRenderer.invoke('desktop:configure-initial-ai', settings),
  finishInitialAi: (mode) => ipcRenderer.invoke('desktop:finish-initial-ai', mode),
  openDataFolder: () => ipcRenderer.invoke('desktop:open-data-folder'),
  retryStartup: () => ipcRenderer.invoke('desktop:retry-startup'),
  quit: () => ipcRenderer.invoke('desktop:quit'),
  onStatus: (callback) => {
    const listener = (_event, status) => callback(status);
    ipcRenderer.on('desktop:status', listener);
    return () => ipcRenderer.removeListener('desktop:status', listener);
  },
  onProgress: (callback) => {
    const listener = (_event, progress) => callback(progress);
    ipcRenderer.on('desktop:progress', listener);
    return () => ipcRenderer.removeListener('desktop:progress', listener);
  },
  onStartupError: (callback) => {
    const listener = (_event, message) => callback(message);
    ipcRenderer.on('desktop:startup-error', listener);
    return () => ipcRenderer.removeListener('desktop:startup-error', listener);
  },
  onAiProgress: (callback) => {
    const listener = (_event, progress) => callback(progress);
    ipcRenderer.on('desktop:ai-progress', listener);
    return () => ipcRenderer.removeListener('desktop:ai-progress', listener);
  },
  onAiSetupRequired: (callback) => {
    const listener = (_event, status) => callback(status);
    ipcRenderer.on('desktop:ai-setup-required', listener);
    return () => ipcRenderer.removeListener('desktop:ai-setup-required', listener);
  },
  onFinishingStartup: (callback) => {
    const listener = (_event, status) => callback(status);
    ipcRenderer.on('desktop:finishing-startup', listener);
    return () => ipcRenderer.removeListener('desktop:finishing-startup', listener);
  },
});
