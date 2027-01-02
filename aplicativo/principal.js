/* Legacy, o escritório digital no Windows: barra de título própria, menu lateral, ícone perto do relógio e avisos mesmo com a janela fechada.
   O conteúdo vem do site, então a sala muda aqui assim que muda lá. Nenhuma senha ou chave fica neste programa. */
const {app, BrowserWindow, Tray, Menu, shell, ipcMain, nativeImage, nativeTheme, session, desktopCapturer, dialog, screen} = require('electron');
const fs = require('fs');
const path = require('path');
const SITE = 'https://legacyresearch.github.io', CASA = SITE + '/app.html#time', TESTE = process.argv.includes('--teste');
app.setPath('userData', path.join(app.getPath('appData'), 'Sala da Legacy'));   // mesma pasta da versão 1.0: o login continua valendo
const GUARDA = path.join(app.getPath('userData'), 'janela.json'), MARCA = path.join(app.getPath('userData'), 'volta-escondido');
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

const barra = color => ({color, symbolColor:'#C9D0D8', height:37});   // preta na abertura, da cor do programa depois

function comecar(){
  nativeTheme.themeSource = 'dark';
  const deixa = (wc, p, o) => ['notifications', 'media', 'display-capture'].includes(p) && daCasa(o);   // avisos, e microfone e tela para a reunião
  session.defaultSession.setDisplayMediaRequestHandler(async (r, ok) => {      // compartilhar a tela: a pessoa escolhe o que mostrar
    const op = (await desktopCapturer.getSources({types:['screen', 'window'], thumbnailSize:{width:0, height:0}})).slice(0, 8);
    const {response} = await dialog.showMessageBox(jan, {type:'question', title:'Compartilhar tela', message:'O que você quer mostrar para o time?', buttons:[...op.map(s => s.name.slice(0, 60)), 'Cancelar'], cancelId:op.length, noLink:false});
    response < op.length ? ok({video:op[response]}) : ok({}); });
  session.defaultSession.setPermissionRequestHandler((wc, p, ok, d) => ok(deixa(wc, p, d.requestingUrl)));
  session.defaultSession.setPermissionCheckHandler((wc, p, o) => deixa(wc, p, o));
  let escondido = process.argv.includes('--escondido'); if (fs.existsSync(MARCA)) { escondido = true; fs.rmSync(MARCA, {force:true}); }
  let b = {width:1440, height:900}; try { const g = JSON.parse(fs.readFileSync(GUARDA, 'utf8')); if (screen.getAllDisplays().some(d => g.x < d.workArea.x + d.workArea.width - 100 && g.x + g.width > d.workArea.x + 100 && g.y >= d.workArea.y - 10 && g.y < d.workArea.y + d.workArea.height - 60)) b = g; } catch (_) {}
  jan = new BrowserWindow({...b, minWidth:760, minHeight:560, show:!escondido, title:'Legacy', titleBarStyle:'hidden', titleBarOverlay:barra('#000000'), icon:path.join(__dirname, 'icone.png'), backgroundColor:'#000000', autoHideMenuBar:true,
    webPreferences:{preload:path.join(__dirname, 'ponte.js'), contextIsolation:true, sandbox:true, nodeIntegration:false, backgroundThrottling:false, additionalArguments:['--versao-legacy=' + app.getVersion()]}});   // sem freio: as mensagens chegam com a janela fechada
  Menu.setApplicationMenu(null); if (b.max && !escondido) jan.maximize();
  const guarda = () => { try { fs.writeFileSync(GUARDA, JSON.stringify({...jan.getNormalBounds(), max:jan.isMaximized()})); } catch (_) {} };
  const w = jan.webContents;
  w.on('before-input-event', (e, t) => { if (t.type !== 'keyDown') return; if (t.key === 'F5' || (t.control && t.key.toLowerCase() === 'r')) w.getURL().startsWith('file:') ? jan.loadURL(CASA) : w.reload(); const k = {1:'predio', 2:'time', 3:'agentes', 4:'team'}[t.key]; if (t.control && !t.alt && k && w.getURL().startsWith(SITE + '/app.html')) { e.preventDefault(); w.executeJavaScript(`legacyIr('${k}')`).catch(() => {}); } if (t.key === 'F11') jan.setFullScreen(!jan.isFullScreen()); if (t.alt && t.key === 'ArrowLeft') w.navigationHistory.goBack(); });
  // site da Legacy abre aqui dentro; o resto vai para o navegador
  const filha = {autoHideMenuBar:true, width:1180, height:820, title:'Legacy', icon:path.join(__dirname, 'icone.png'), backgroundColor:'#0A0C14'};
  const praSala = u => /^\/(app|sala|andar|noticias)\.html$/.test(new URL(u).pathname), vaPara = v => { abrir(); w.executeJavaScript(`legacyIr('${v}')`).catch(() => {}); };
  const cuida = (e, u) => { if (!daCasa(u)) { e.preventDefault(); return fora(u); } if (new URL(u).pathname === '/app.html' || !w.getURL().startsWith(SITE + '/app.html')) return;
    e.preventDefault(); if (praSala(u)) return vaPara('time'); if (new URL(u).pathname === '/team.html') return vaPara('team'); const f = new BrowserWindow(filha); f.loadURL(u); };
  w.on('will-navigate', cuida); w.on('will-redirect', cuida);
  w.setWindowOpenHandler(({url}) => { if (daCasa(url)) { if (praSala(url)) { vaPara('time'); return {action:'deny'}; } return {action:'allow', overrideBrowserWindowOptions:filha}; } if (url === 'about:blank') return {action:'allow', overrideBrowserWindowOptions:{show:false}}; fora(url); return {action:'deny'}; });
  w.on('did-create-window', (f, d) => { if (daCasa(d.url)) { f.webContents.on('will-navigate', cuida2); return; } const vai = (e, u) => { e.preventDefault(); fora(u); if (!f.isDestroyed()) f.destroy(); }; f.webContents.on('will-navigate', vai); setTimeout(() => { if (!f.isDestroyed()) f.destroy(); }, 30000); });   // arquivos da sala
  function cuida2(e, u){ if (!daCasa(u)) { e.preventDefault(); fora(u); } }
  w.on('did-fail-load', (e, cod, txt, u, principal) => { if (principal && cod !== -3) jan.loadFile(path.join(__dirname, 'sem-internet.html')); });
  w.on('did-finish-load', () => visivel(jan.isVisible() && !jan.isMinimized()));
  jan.on('close', e => { guarda(); if (saindo) return; e.preventDefault(); jan.hide(); visivel(false); });
  jan.on('minimize', () => visivel(false)); jan.on('restore', () => visivel(true)); jan.on('show', () => visivel(true));
  ipcMain.on('abrir', e => { if (daCasa(e.senderFrame && e.senderFrame.url)) abrir(); });
  ipcMain.on('pronto', e => { if (daCasa(e.senderFrame && e.senderFrame.url)) jan.setTitleBarOverlay(barra('#0B0D10')); });
  w.on('did-start-navigation', d => { if (d.isMainFrame && !d.isSameDocument) jan.setTitleBarOverlay(barra('#000000')); });
  ipcMain.on('tentar', () => jan.loadURL(CASA));
  ipcMain.on('pisca', e => { if (daCasa(e.senderFrame && e.senderFrame.url) && !jan.isFocused()) jan.flashFrame(true); }); jan.on('focus', () => jan.flashFrame(false));
  const at = require('./atualiza.js')({app, jan, MARCA, sair:() => { saindo = true; }});
  ipcMain.on('reiniciar', (e, quieto) => { if (daCasa(e.senderFrame && e.senderFrame.url)) at.instala(!!quieto); });

  icone = new Tray(nativeImage.createFromPath(path.join(__dirname, 'icone.png')).resize({width:32, height:32}));
  icone.setToolTip('Legacy'); icone.on('click', abrir);
  const inicio = {args:['--escondido']};
  const menu = () => icone.setContextMenu(Menu.buildFromTemplate([
    {label:'Abrir o escritório', click:() => { abrir(); if (!jan.webContents.getURL().startsWith(SITE + '/app.html')) jan.loadURL(CASA); }},
    {label:'Atualizar', click:() => { abrir(); jan.loadURL(CASA); jan.webContents.reload(); }},
    {type:'separator'},
    {label:'Abrir junto com o Windows', type:'checkbox', checked:app.getLoginItemSettings(inicio).openAtLogin, click:i => { app.setLoginItemSettings({openAtLogin:i.checked, ...inicio}); menu(); }},
    {type:'separator'},
    {label:'Versão ' + app.getVersion(), enabled:false}, {label:'Sair', click:() => app.quit()}]));
  menu(); if (TESTE) require('./teste.js')({app, jan, abrir, SITE});
  const casa = () => { w.once('did-navigate', () => w.navigationHistory.clear()); jan.loadURL(CASA).catch(() => {}); };   // a abertura fica na tela até o site chegar
  jan.loadFile(path.join(__dirname, 'abertura.html')).then(casa, casa);
}
