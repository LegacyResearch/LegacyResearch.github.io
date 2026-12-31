const {contextBridge, ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('legacyApp', {abrir:() => ipcRenderer.send('abrir'), tentar:() => ipcRenderer.send('tentar')});
