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
    copyLink: () => ipcRenderer.invoke('connection:copy-link'),
    settings: () => ipcRenderer.invoke('connection:settings'),
    onState: (callback) => ipcRenderer.on('connection:state', (_event, state) => callback(state))
  });
}

// The DevOne page asks for the update state and shows an Update button (main.js checks that the
// page is the connected server's).
if (location.protocol === 'http:' || location.protocol === 'https:') {
  contextBridge.exposeInMainWorld('devoneUpdates', {
    get: () => ipcRenderer.invoke('updates:get'),
    install: () => ipcRenderer.invoke('updates:install'),
    onState: (callback) => {
      const listener = (_event, state) => callback(state);
      ipcRenderer.on('updates:state', listener);
      return () => ipcRenderer.removeListener('updates:state', listener);
    }
  });
}

// Paseo on the Agents page opens folders in editors and picks folders through the DevOne page
// (main.js checks the page, editors.js checks the request).
if (location.protocol === 'http:' || location.protocol === 'https:') {
  contextBridge.exposeInMainWorld('devoneHost', {
    capabilities: () => ipcRenderer.invoke('host:capabilities'),
    listEditors: () => ipcRenderer.invoke('host:editors'),
    openEditor: (input) => ipcRenderer.invoke('host:open-editor', input),
    pickDirectory: () => ipcRenderer.invoke('host:pick-directory')
  });
}
