/* O programa se atualiza sozinho: procura versão nova na página de downloads do GitHub ao abrir e a cada 4 horas,
   baixa em segundo plano (com conferência do arquivo) e troca quando a janela está fechada, ou quando a pessoa clica no aviso. */
const fs = require('fs'), {autoUpdater} = require('electron-updater');
module.exports = ({app, jan, MARCA, sair}) => {
  autoUpdater.autoDownload = true; autoUpdater.autoInstallOnAppQuit = true; autoUpdater.allowDowngrade = false;
  const ve = () => { if (app.isPackaged) autoUpdater.checkForUpdates().catch(() => {}); }; let pronta = false;
  const avisa = () => jan.webContents.executeJavaScript('window.legacyPrograma && legacyPrograma()').catch(() => {});
  autoUpdater.on('update-downloaded', () => { pronta = true; if (process.argv.includes('--teste-atualiza')) return setTimeout(() => instala(true), 1000); avisa(); });
  autoUpdater.on('error', () => {}); jan.on('hide', () => { if (pronta) setTimeout(() => { if (!jan.isVisible()) avisa(); }, 60000); });
  setTimeout(ve, process.argv.includes('--teste-atualiza') ? 1000 : 20000); setInterval(ve, 4 * 3600000);
  function instala(quieto){ if (!pronta) return; if (quieto) try { fs.writeFileSync(MARCA, ''); } catch (_) {} sair(); autoUpdater.quitAndInstall(true, true); }
  return {instala};
};
