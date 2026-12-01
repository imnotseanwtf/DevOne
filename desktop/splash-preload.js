// Feeds the boot screen (ui/splash.html) the app's real startup stages. It runs
// in the app window for its whole life, so it only exposes anything on file pages.
const { contextBridge, ipcRenderer } = require('electron');

if (location.protocol === 'file:') {
  contextBridge.exposeInMainWorld('devoneSplash', {
    getStages: () => ipcRenderer.invoke('splash:stages'),
    onStage: (callback) => ipcRenderer.on('splash:stage', (_event, stage) => callback(stage))
  });
}

if (location.protocol === 'file:') {
  contextBridge.exposeInMainWorld('devoneConnection', {
    get: () => ipcRenderer.invoke('connection:get'),
    retry: () => ipcRenderer.invoke('connection:retry'),
    signIn: () => ipcRenderer.invoke('connection:sign-in'),
    cancel: () => ipcRenderer.invoke('connection:cancel'),
    settings: () => ipcRenderer.invoke('connection:settings'),
    onState: (callback) => ipcRenderer.on('connection:state', (_event, state) => callback(state))
  });
}
