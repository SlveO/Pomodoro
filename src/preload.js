// preload.js
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('appWindow', {
  minimize: () => ipcRenderer.invoke('win:minimize'),
  toggleMaximize: () => ipcRenderer.invoke('win:toggle-max'),
  toggleFullscreen: () => ipcRenderer.invoke('win:toggle-full'),
  close: () => ipcRenderer.invoke('win:close'),
  isMaximized: () => ipcRenderer.invoke('win:isMax'),
  onWinState: (cb) => ipcRenderer.on('win:state', (_e, state) => cb?.(state)),
  onMaximize: (cb) => ipcRenderer.on('win:maximized', cb),
  onUnmaximize: (cb) => ipcRenderer.on('win:unmaximized', cb)
});

contextBridge.exposeInMainWorld('electronAPI', {
  notify: (msg) => ipcRenderer.invoke("notify", msg)
});

