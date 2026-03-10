const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('imeluDocx', {
  getBackendUrl: () => ipcRenderer.sendSync('get-backend-url'),
  onBackendUrl: (cb) => ipcRenderer.on('backend-url', (_, url) => cb(url)),
  selectProjectFolder: () => ipcRenderer.invoke('select-project-folder'),
  apiRequest: (method, urlPath, body) =>
    ipcRenderer.invoke('api-request', { method, path: urlPath, body }),
});
