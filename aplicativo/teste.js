/* Conferência automática no Windows do GitHub: abre, espera a sala, fecha a janela e vê se o programa continua vivo. */
const fs = require('fs'), path = require('path');
module.exports = async ({app, jan, abrir, SITE}) => { const pasta = process.env.PASTA_TESTE || '.', r = {}, js = c => jan.webContents.executeJavaScript(c), dorme = ms => new Promise(k => setTimeout(k, ms));
  const foto = async n => fs.writeFileSync(path.join(pasta, n), (await jan.webContents.capturePage()).toPNG());
  try { r.inicio = []; for (const t0 = Date.now(); Date.now() - t0 < 20000;) { const i = await jan.webContents.capturePage(), {width:W, height:H} = i.getSize(), b = i.toBitmap(), cor = (x, y) => { const k = 4 * (Math.floor(y * H) * W + Math.floor(x * W)); return W ? [b[k + 2], b[k + 1], b[k]].join() : '-'; };
      const s = (jan.webContents.getURL().split('/').pop() || '-') + ' canto ' + cor(.02, .5) + ' meio ' + cor(.5, .5); if (!r.inicio.length || !r.inicio.at(-1).endsWith(s)) r.inicio.push((Date.now() - t0) + 'ms ' + s); await dorme(150); } r.inicio = r.inicio.slice(0, 12);
    r.url = jan.webContents.getURL(); r.titulo = jan.getTitle(); r.ponte = await js('typeof legacyApp.abrir'); r.avisos = await js('Notification.permission'); r.casca = await js('document.body.className'); r.versao = await js('legacyApp.versao'); r.abertura = await js("document.getElementById('abre').classList.contains('foi')");
    r.semLogin = await js("!document.querySelector('#f-sala').contentDocument.getElementById('porta-sala').hidden"); await foto('1-sala.png');
    await js("document.querySelector('[data-v=predio]').click()"); await dorme(8000); await foto('2-predio.png');
    jan.close(); await dorme(1500); r.fechadaMasViva = !jan.isDestroyed() && !jan.isVisible(); r.cenaParada = await js("document.querySelector('#f-sala').contentWindow.eval('parado')"); r.focoFechada = await js('document.hasFocus()');
    await js('legacyApp.abrir()'); await dorme(1500); r.voltou = jan.isVisible(); r.predioNaTela = (await js("document.querySelector('#f-andar').classList.contains('on')"));
    await js("legacyIr('team')"); await dorme(6000); r.login = await js("!document.querySelector('#f-team').contentDocument.getElementById('v-login').classList.contains('hide')"); r.continuaNoApp = jan.webContents.getURL(); await foto('3-login.png');
  } catch (e) { r.erro = String(e && e.stack || e); }
  fs.writeFileSync(path.join(pasta, 'resultado.json'), JSON.stringify(r, null, 1)); app.exit(0); };
