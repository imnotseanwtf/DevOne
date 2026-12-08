// Exposes the Remote access window's actions to remote.html.
const { contextBridge, ipcRenderer } = require('electron');

if (location.protocol === 'file:') {
  contextBridge.exposeInMainWorld('devoneRemote', {
    get: () => ipcRenderer.invoke('remote:get'),
    copy: (what) => ipcRenderer.invoke('remote:copy', what)
  });
}
