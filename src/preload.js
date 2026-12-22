const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('petAPI', {
  getInitialConfig: () => ipcRenderer.invoke('get-initial-config'),
  setIgnoreMouse: (ignore) => ipcRenderer.send('set-ignore-mouse', Boolean(ignore)),
  sendStatus: (status) => ipcRenderer.send('pet-status', status),
  onDisplayMetrics: (cb) => ipcRenderer.on('display-metrics', (_e, data) => cb(data)),
  onCommand: (cb) => ipcRenderer.on('pet-command', (_e, msg) => cb(msg)),
});
