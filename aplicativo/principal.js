/* Sala da Legacy para Windows: janela própria, ícone perto do relógio e avisos mesmo com a janela fechada.
   O conteúdo vem do site, então a sala muda aqui assim que muda lá. Nenhuma senha ou chave fica neste programa. */
const {app, BrowserWindow, Tray, Menu, shell, ipcMain, nativeImage, session} = require('electron');
const path = require('path');
const SITE = 'https://legacyresearch.github.io', CASA = SITE + '/app.html#time', TESTE = process.argv.includes('--teste');
let jan = null, icone = null, saindo = false;
const daCasa = u => { try { return new URL(u).origin === SITE; } catch (_) { return false; } };
const fora = u => { try { if (new URL(u).protocol === 'https:') shell.openExternal(u); } catch (_) {} };

app.setAppUserModelId('io.github.legacyresearch.sala');      // sem isto o Windows não mostra os avisos com o nome certo
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => abrir());
  app.on('before-quit', () => { saindo = true; });
  app.on('window-all-closed', () => {});                     // continua perto do relógio
  app.whenReady().then(comecar);
}

function visivel(v){ if (jan && daCasa(jan.webContents.getURL())) jan.webContents.executeJavaScript(`window.legacyJanela && legacyJanela(${v})`).catch(() => {}); }
function abrir(){ if (!jan) return; if (jan.isMinimized()) jan.restore(); jan.show(); jan.focus(); visivel(true); }

function comecar(){
  const deixa = (wc, p, o) => p === 'notifications' && daCasa(o);
  session.defaultSession.setPermissionRequestHandler((wc, p, ok, d) => ok(deixa(wc, p, d.requestingUrl)));
  session.defaultSession.setPermissionCheckHandler((wc, p, o) => deixa(wc, p, o));
  const escondido = process.argv.includes('--escondido');
  jan = new BrowserWindow({width:1440, height:900, minWidth:420, minHeight:560, show:!escondido, title:'Sala da Legacy', icon:path.join(__dirname, 'icone.png'), backgroundColor:'#07090D', autoHideMenuBar:true,
    webPreferences:{preload:path.join(__dirname, 'ponte.js'), contextIsolation:true, sandbox:true, nodeIntegration:false, backgroundThrottling:false}});   // sem freio: as mensagens chegam com a janela fechada
  Menu.setApplicationMenu(null);
  const w = jan.webContents;
  w.on('before-input-event', (e, t) => { if (t.type !== 'keyDown') return; if (t.key === 'F5' || (t.control && t.key.toLowerCase() === 'r')) w.getURL().startsWith('file:') ? jan.loadURL(CASA) : w.reload(); if (t.key === 'F11') jan.setFullScreen(!jan.isFullScreen()); if (t.alt && t.key === 'ArrowLeft') w.navigationHistory.goBack(); });
  // site da Legacy abre aqui dentro; o resto vai para o navegador
  const cuida = (e, u) => { if (!daCasa(u)) { e.preventDefault(); fora(u); } };
  w.on('will-navigate', cuida); w.on('will-redirect', cuida);
  w.setWindowOpenHandler(({url}) => { if (daCasa(url)) { jan.loadURL(url); return {action:'deny'}; } if (url === 'about:blank') return {action:'allow', overrideBrowserWindowOptions:{show:false}}; fora(url); return {action:'deny'}; });
  w.on('did-create-window', f => { const vai = (e, u) => { e.preventDefault(); fora(u); if (!f.isDestroyed()) f.destroy(); }; f.webContents.on('will-navigate', vai); setTimeout(() => { if (!f.isDestroyed()) f.destroy(); }, 30000); });   // arquivos da sala
  w.on('did-fail-load', (e, cod, txt, u, principal) => { if (principal && cod !== -3) jan.loadFile(path.join(__dirname, 'sem-internet.html')); });
  w.on('did-finish-load', () => visivel(jan.isVisible() && !jan.isMinimized()));
  jan.on('close', e => { if (saindo) return; e.preventDefault(); jan.hide(); visivel(false); });
  jan.on('minimize', () => visivel(false)); jan.on('restore', () => visivel(true)); jan.on('show', () => visivel(true));
  ipcMain.on('abrir', e => { if (daCasa(e.senderFrame && e.senderFrame.url)) abrir(); });
  ipcMain.on('tentar', () => jan.loadURL(CASA));

  icone = new Tray(nativeImage.createFromPath(path.join(__dirname, 'icone.png')).resize({width:32, height:32}));
  icone.setToolTip('Sala da Legacy'); icone.on('click', abrir);
  const inicio = {args:['--escondido']};
  const menu = () => icone.setContextMenu(Menu.buildFromTemplate([
    {label:'Abrir a sala', click:() => { abrir(); if (!jan.webContents.getURL().startsWith(SITE + '/app.html')) jan.loadURL(CASA); }},
    {label:'Atualizar', click:() => { abrir(); jan.loadURL(CASA); jan.webContents.reload(); }},
    {type:'separator'},
    {label:'Abrir junto com o Windows', type:'checkbox', checked:app.getLoginItemSettings(inicio).openAtLogin, click:i => { app.setLoginItemSettings({openAtLogin:i.checked, ...inicio}); menu(); }},
    {type:'separator'},
    {label:'Sair', click:() => app.quit()}]));
  menu(); jan.loadURL(CASA);
  if (TESTE) require('./teste.js')({app, jan, abrir, SITE});
}
