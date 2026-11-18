const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('cloudView', {
  library: () => ipcRenderer.invoke('library:read'),
  openFolder: () => ipcRenderer.invoke('library:folder'),
  image: id => ipcRenderer.invoke('library:image', id),
  basemap: () => ipcRenderer.invoke('map:basemap'),
  saveCalibration: (id, calibration) => ipcRenderer.invoke('library:calibration', id, calibration),
});
