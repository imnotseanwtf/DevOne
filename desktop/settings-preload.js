// Exposes the connection settings actions to settings.html.
const { contextBridge, ipcRenderer } = require('electron');

if (location.protocol === 'file:') {
  contextBridge.exposeInMainWorld('devone', {
    getDatabase: () => ipcRenderer.invoke('database:get'),
    testDatabase: (url) => ipcRenderer.invoke('database:test', url),
    saveDatabase: (settings) => ipcRenderer.invoke('database:save', settings),
    saveServer: (url) => ipcRenderer.invoke('server:save', url),
    reset: () => ipcRenderer.invoke('app:reset')
  });
}
