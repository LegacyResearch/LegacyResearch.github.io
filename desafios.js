/* Desafios: competições de mercado que aceitam alunos de faculdade brasileira. Lê dados/desafios.json, atualizado a cada 15 dias. */
(() => {
const el = document.getElementById('p-desafios'), $d = id => document.getElementById(id);
const e = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]));
const BAND = {Brasil:'<svg class="ds-fl" viewBox="0 0 20 14" aria-hidden="true"><rect width="20" height="14" fill="#1F9D43"/><path d="M10 1.6 18.2 7 10 12.4 1.8 7z" fill="#F7D117"/><circle cx="10" cy="7" r="3.1" fill="#1D3E8F"/></svg>',
  EUA:'<svg class="ds-fl" viewBox="0 0 20 14" aria-hidden="true"><rect width="20" height="14" fill="#fff"/><g fill="#C8283C">' + [0, 2, 4, 6, 8, 10, 12].map(i => `<rect y="${i * 14 / 13}" width="20" height="${14 / 13}"/>`).join('') + '</g><rect width="8.5" height="7.55" fill="#2A3D7A"/></svg>'};
const dia = s => s ? s.split('-').reverse().join('/') : '', hoje = () => new Date().toLocaleDateString('en-CA', {timeZone:'America/Sao_Paulo'});
const falta = s => Math.round((Date.parse(s) - Date.parse(hoje())) / 864e5);
let J = null, pais = '', temas = new Set();
const aberto = x => !!x.inscricoes_ate && falta(x.inscricoes_ate) >= 0;
function card(x){ const ab = aberto(x), f = ab ? falta(x.inscricoes_ate) : 0;
  return `<article class="ds-c"><div class="ds-top">${BAND[x.pais] || ''}<span>${x.pais === 'EUA' ? 'Estados Unidos' : 'Brasil'}</span><em class="${ab ? (f <= 15 ? 'lg' : 'ab') : ''}">${ab ? (f <= 15 ? 'Fecha logo' : 'Inscrições abertas') : 'Próxima edição'}</em></div>
  <h3>${e(x.titulo)}</h3><div class="org">${e(x.org)}</div><div class="ds-tg">${(x.temas || []).map(t => `<span>${e(t)}</span>`).join('')}</div>
  <div class="ds-dt"><div><small>${x.divulgado ? (ab ? 'Divulgado em' : 'Última edição saiu em') : 'Conferido em'}</small><b>${dia(x.divulgado || x.visto)}</b></div><div><small>Inscrições até</small><b>${ab ? dia(x.inscricoes_ate) : 'A definir'}</b>${ab ? `<span>${f === 0 ? 'fecha hoje' : f === 1 ? 'falta 1 dia' : 'faltam ' + f + ' dias'}</span>` : ''}</div></div>
  <button type="button" aria-expanded="false">Saiba mais</button>
  <div class="ds-det" hidden><p>${e(x.resumo)}</p><dl>${!ab && x.proxima ? `<dt>Próxima</dt><dd>${e(x.proxima)}</dd>` : ''}<dt>Quando</dt><dd>${e(x.evento)}</dd><dt>Quem pode</dt><dd>${e(x.quem)}</dd><dt>Prêmio</dt><dd>${e(x.premio)}</dd></dl>
  ${/^https?:\/\//.test(x.link) ? `<a href="${e(x.link)}" target="_blank" rel="noopener">Abrir a página do desafio</a>` : ''}</div></article>`; }
function lista(){ const L = J.desafios.filter(x => (!pais || x.pais === pais) && (!temas.size || x.temas.some(t => temas.has(t))));
  const ab = L.filter(aberto).sort((a, b) => a.inscricoes_ate.localeCompare(b.inscricoes_ate)), pr = L.filter(x => !aberto(x) && x.proxima);
  $d('ds-l').innerHTML = (ab.length ? `<h2 class="ds-sec">Inscrições abertas</h2><div class="ds-gr">${ab.map(card).join('')}</div>` : '') + (pr.length ? `<h2 class="ds-sec">Próximas edições</h2><div class="ds-gr">${pr.map(card).join('')}</div>` : '') || '<div class="vazio">Nenhum desafio com esses filtros.</div>'; }
function filtros(){ const T = [...new Set(J.desafios.flatMap(x => x.temas))].sort();
  $d('ds-f').innerHTML = [['', 'Todos'], ['Brasil', 'Brasil'], ['EUA', 'EUA']].map(([v, n]) => `<button type="button" data-p="${v}" aria-pressed="${pais === v}">${BAND[v] || ''}${n}</button>`).join('') + '<i></i>' + T.map(t => `<button type="button" data-t="${e(t)}" aria-pressed="${temas.has(t)}">${e(t)}</button>`).join(''); }
async function carrega(){ if (J) return J; const r = await fetch('dados/desafios.json?d=' + hoje()); if (!r.ok) throw 0; J = await r.json();
  const n = J.desafios.filter(aberto).length; $d('n-desafios').textContent = n; $d('n-desafios').classList.toggle('hide', !n); return J; }
el.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return;
  if (b.dataset.p != null) { pais = b.dataset.p; filtros(); lista(); } else if (b.dataset.t) { temas.has(b.dataset.t) ? temas.delete(b.dataset.t) : temas.add(b.dataset.t); filtros(); lista(); }
  else { const d = b.nextElementSibling; if (!d) return; d.hidden = !d.hidden; b.setAttribute('aria-expanded', String(!d.hidden)); b.textContent = d.hidden ? 'Saiba mais' : 'Fechar'; } });
window.verDesafios = async () => { try { await carrega(); $d('ds-at').innerHTML = `Atualizado em ${dia(J.atualizado)}<br>Próxima pesquisa em ${dia(J.proxima_pesquisa)}`; filtros(); lista(); }
  catch (x) { $d('ds-l').innerHTML = '<div class="vazio">Não deu para carregar os desafios. Atualize a página.</div>'; } };
carrega().catch(() => {});
if (location.hash === '#desafios') window.verDesafios();
})();
