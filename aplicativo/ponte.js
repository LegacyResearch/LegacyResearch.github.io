const {contextBridge, ipcRenderer} = require('electron');
const v = (process.argv.find(a => a.startsWith('--versao-legacy=')) || '').split('=')[1] || '1.1';
contextBridge.exposeInMainWorld('legacyApp', {versao:v, abrir:() => ipcRenderer.send('abrir'), pronto:() => ipcRenderer.send('pronto'), tentar:() => ipcRenderer.send('tentar'), pisca:() => ipcRenderer.send('pisca'), reiniciar:quieto => ipcRenderer.send('reiniciar', quieto)});
