const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  launchApp: (url, appName) => ipcRenderer.invoke('launch-app', url, appName),
  getApps: () => ipcRenderer.invoke('get-apps'),
  saveApp: (appData) => ipcRenderer.invoke('save-app', appData),
  deleteApp: (id) => ipcRenderer.invoke('delete-app', id),
  minimizeWindow: () => ipcRenderer.send('window-minimize'),
  maximizeWindow: () => ipcRenderer.send('window-maximize'),
  closeWindow: () => ipcRenderer.send('window-close'),
  onPageLoading: (callback) => ipcRenderer.on('page-loading', (event, isLoading) => callback(isLoading)),
  downloadVideo: (url) => ipcRenderer.invoke('download-video', url),
  onDownloadProgress: (callback) => ipcRenderer.on('download-progress', (event, data) => callback(data)),
  getSupportedSites: () => ipcRenderer.invoke('get-supported-sites'),
  openExternal: (url) => ipcRenderer.send('open-external', url)
});