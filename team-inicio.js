/* Início com widgets, presença na Sala da Legacy, Indicadores econômicos e Calendário de posts.
   Usa o que o team.html expõe em window.TEAM (banco, quem é você, datas do pregão). */
(() => {
const T = window.TEAM, $ = id => document.getElementById(id), esc = T.esc, sb = T.sb;
const eu = () => T.ME, perfis = () => T.PERFIS;
const nomeDe = p => p ? (p.nome || (p.email || '?').split('@')[0]).trim() : 'Alguém';
const prim = p => nomeDe(p).split(' ')[0];
const corDe = p => (p && p.boneco && p.boneco.camisa) || T.cor(nomeDe(p));
const iniDe = p => nomeDe(p).split(/\s+/).slice(0, 2).map(x => x[0] || '').join('').toUpperCase();
const DSEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const curta = d => { const [a, m, dd] = d.split('-').map(Number); return `${DSEM[new Date(a, m - 1, dd).getDay()]} ${String(dd).padStart(2, '0')}/${String(m).padStart(2, '0')}`; };
const ddmm = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
const MES_NOME = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/* ================= presença: quem está no site agora (e na sala) ================= */
const pedidos = new Set(); let canal = null, presentes = {}, abaAtual = 'Início', desde = Date.now(), chegando = false;
function meuEstado(){ return {aba:abaAtual, desde, chegando}; }
function track(){ if (canal) canal.track(meuEstado()); }
function iniciarPresenca(){
  if (canal) return;
  canal = sb.channel('legacy-sala', {config:{presence:{key:eu().id}}});
  canal.on('presence', {event:'sync'}, () => { presentes = canal.presenceState(); widgetSala(); pilulaSala();
    // alguém que entrou depois que a página abriu (ex.: primeiro acesso): recarrega os perfis e redesenha
    const novos = Object.keys(presentes).filter(id => presentes[id].length && !perfis().some(p => p.id === id) && !pedidos.has(id));
    if (novos.length) { novos.forEach(id => pedidos.add(id)); T.carregarPerfis().then(() => { widgetSala(); pilulaSala(); }); } })
    .on('postgres_changes', {event:'*', schema:'public', table:'avisos'}, () => carregarAvisos().then(widgetMural))
    .on('postgres_changes', {event:'*', schema:'public', table:'posts'}, () => carregarPosts().then(() => { desenhaPosts(); if (!$('p-cal').classList.contains('hide')) desenhaCal(); }))
    .subscribe(st => { if (st === 'SUBSCRIBED') track(); });
}
const ativos = () => perfis().filter(p => presentes[p.id] && presentes[p.id].length);
const ondeEsta = id => { const m = presentes[id] || []; const s = m.find(x => x.aba === 'Sala da Legacy'); return s ? 'Sala da Legacy' : (m[m.length - 1] || {}).aba || ''; };
function pilulaSala(){ const a = ativos(), b = $('sala-pilula'); if (!b) return;
  b.querySelector('.rost').innerHTML = a.slice(0, 5).map(p => `<i style="background:${corDe(p)}" title="${esc(nomeDe(p))}">${esc(iniDe(p)[0] || '?')}</i>`).join('');
  b.setAttribute('aria-label', `Abrir a Sala da Legacy. ${a.length} ${a.length === 1 ? 'pessoa' : 'pessoas'} no site agora.`);
  const rodo = $('cam-rod'); if (rodo && !chModo) { const out = a.filter(p => p.id !== eu().id); rodo.textContent = `Câmera do seu monitor · ${out.length ? out.map(prim).join(', ') + (out.length === 1 ? ' também está' : ' também estão') + ' na sala' : 'só você na sala agora'} · abrir ↗`; } }
function widgetSala(){ const el = $('w-sala-l'); if (!el) return; const a = new Set(ativos().map(p => p.id));
  const lista = perfis().slice().sort((x, y) => a.has(y.id) - a.has(x.id));
  el.innerHTML = lista.slice(0, 5).map(p => { const on = a.has(p.id), aba = on ? ondeEsta(p.id) : '';
    return `<span class="w-pes${on ? '' : ' fora'}"><i style="background:${corDe(p)}">${esc(iniDe(p)[0] || '?')}</i><span>${esc(nomeDe(p))}${p.id === eu().id ? ' (você)' : ''}<small>${on ? 'Na mesa · ' + esc(aba) : p.ultimo_acesso ? 'Ausente' : 'Convite pendente'}</small></span></span>`; }).join(''); }

/* ================= sala: abrir como app ================= */
function abrirSala(e){ if (e) e.preventDefault(); if (document.body.classList.contains('org')) return;
  try { if (parent !== self && parent.legacyApp) { parent.postMessage({tipo:'legacy-ir', para:'time'}, location.origin); return; } } catch (_) {}   // dentro do programa: só troca de lugar
  if (window.legacyApp) { location.href = 'app.html#time'; return; }                                  // já está no aplicativo
  if (/Windows NT/.test(navigator.userAgent)) { location.href = 'baixar.html'; return; }             // no Windows, a sala é o aplicativo
  // janela própria, sem abas nem barra de endereço, como um app; se já estiver aberta, só vai para ela
  const w = Math.min(1480, screen.availWidth - 60), h = Math.min(920, screen.availHeight - 60), l = Math.max(0, (screen.availWidth - w) / 2 + (screen.availLeft || 0)), t = Math.max(0, (screen.availHeight - h) / 2 + (screen.availTop || 0));
  const j = window.open('sala.html', 'legacy-sala-app', `popup=yes,width=${w},height=${h},left=${l},top=${t}`); if (j) j.focus(); else location.href = 'sala.html'; }

/* ================= câmera: liga como TV e espera você chegar ================= */
const lePres = () => { try { const p = JSON.parse(localStorage.getItem('legacy-presenca')); return p && Date.now() - p.visto < 90000 ? p : null; } catch (_) { return null; } };
const marcaChegada = () => { try { localStorage.setItem('legacy-presenca', JSON.stringify({chegou:Date.now(), visto:Date.now()})); } catch (_) {} };
setInterval(() => { try { const p = JSON.parse(localStorage.getItem('legacy-presenca')); if (p) { p.visto = Date.now(); localStorage.setItem('legacy-presenca', JSON.stringify(p)); } } catch (_) {} }, 15000);
let chModo = null, chSeg = null;
function chegar(modo){ const card = $('cam-link'), camF = card.querySelector('iframe'), selo = card.querySelector('.aovivo');
  chModo = modo === 'ja' ? null : modo; card.classList.toggle('chegando', modo !== 'ja'); card.classList.remove('liga'); card.classList.add('espera');
  camF.onload = () => { if (camF.src === 'about:blank') return; setTimeout(() => { card.classList.remove('espera'); void card.offsetWidth; card.classList.add('liga'); }, 350); };
  camF.src = 'sala.html?cam=1' + (modo === 'ja' ? '' : '&vazia=1') + '&t=' + Date.now();
  if (modo === 'ja') { selo.innerHTML = '<i></i>SUA CÂMERA'; pilulaSala(); return; }
  chegando = true; track(); selo.innerHTML = '<i></i>SUA CÂMERA · ESPERANDO VOCÊ'; $('cam-rod').textContent = 'Câmera ligada · você está entrando na sala…';
  clearTimeout(chSeg); chSeg = setTimeout(chegou, 20000); }
function chegou(){ if (!chModo) return; marcaChegada(); chModo = null; clearTimeout(chSeg); $('cam-link').classList.remove('chegando');
  $('cam-link').querySelector('.aovivo').innerHTML = '<i></i>SUA CÂMERA'; chegando = false; track(); pilulaSala(); }
addEventListener('message', e => { if (e.origin !== location.origin || !e.data) return;
  if (e.data.tipo === 'chegou') chegou();
  if (e.data.tipo === 'boneco-salvo') { $('boas-vindas').hidden = true; T.carregarPerfis().then(() => { chegar('vazia'); widgetSala(); pilulaSala(); }); } });
function abrirPersonagem(){ const m = $('boas-vindas'); m.querySelector('iframe').src = 'sala.html?editor=1'; m.hidden = false; }

/* ================= widgets ================= */
const NOMES = {cam:['Sua câmera', 'Você na Sala da Legacy', 'cam'], teses:['Teses', 'Situação de cada tese', 'tese'], op:['Análise operacional', 'Pregão de hoje, teses e placar', 'op'],
  posts:['Posts', 'Próximo post e o que está em produção', 'posts'], sala:['Na sala agora', 'Quem está on-line e em qual aba', 'sala'], placar:['Placar do mês', 'Quantas teses do pregão acertamos', 'placar'],
  ibov:['Ibovespa', 'Último fechamento', 'ibov'], mural:['Mural', 'Avisos do time', 'mural'], agenda:['Indicadores de hoje', 'Agenda econômica do dia, puxada pelo robô', 'relogio']};
const PADRAO = {ordem:['cam', 'teses', 'op', 'agenda', 'posts', 'sala', 'placar', 'ibov', 'mural'], tam:{cam:'p', teses:'p', op:'p', agenda:'m', posts:'p', sala:'p', placar:'p', ibov:'p', mural:'p'}, fora:['ibov', 'mural']};
let ini = null;
const telaW = () => document.querySelector('.atalhos'), W = id => telaW().querySelector(`[data-w="${id}"]`);
function guarda(){ sb.from('perfis').update({inicio:ini}).eq('id', eu().id).then(({error}) => { if (!error) eu().inicio = ini; }); }
function montaInicio(){ for (const id of Object.keys(NOMES)) { const el = W(id); if (!el) continue; if (!ini.ordem.includes(id)) ini.ordem.push(id);
    el.style.order = ini.ordem.indexOf(id); el.classList.remove('t-p', 't-m', 't-g'); el.classList.add('t-' + (ini.tam[id] || 'p')); el.classList.toggle('fora-tela', ini.fora.includes(id));
    el.querySelectorAll('.wd-t button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === (ini.tam[id] || 'p'))); } }
function prepararOrganizar(){
  for (const id of Object.keys(NOMES)) { const el = W(id); if (!el || el.querySelector('.wd-c')) continue; const c = document.createElement('span'); c.className = 'wd-c';
    c.innerHTML = `<button type="button" class="wd-x" data-tirar="${id}" aria-label="Tirar ${NOMES[id][0]}">−</button>
      <span class="wd-m"><button type="button" data-mov="-1" data-id="${id}" aria-label="Mover para trás">◀</button><button type="button" data-mov="1" data-id="${id}" aria-label="Mover para frente">▶</button></span>
      <span class="wd-t" role="group" aria-label="Tamanho">${['p', 'm', 'g'].map(t => `<button type="button" data-t="${t}" data-id="${id}" aria-pressed="false">${t.toUpperCase()}</button>`).join('')}</span>`; el.appendChild(c); }
  const tela = telaW(), org = on => { document.body.classList.toggle('org', on); tela.querySelectorAll('[data-w]').forEach(el => el.draggable = on); if (!on) guarda(); };
  $('ini-editar').onclick = () => org(true); $('ini-pronto').onclick = () => org(false);
  $('ini-padrao').onclick = () => { ini = JSON.parse(JSON.stringify(PADRAO)); montaInicio(); };
  tela.addEventListener('click', e => { if (!document.body.classList.contains('org')) return; const b = e.target.closest('button'); e.preventDefault(); e.stopPropagation(); if (!b) return;
    if (b.dataset.tirar) ini.fora.push(b.dataset.tirar); else if (b.dataset.t) ini.tam[b.dataset.id] = b.dataset.t;
    else if (b.dataset.mov) { const vis = ini.ordem.filter(x => !ini.fora.includes(x)), i = vis.indexOf(b.dataset.id), j = i + +b.dataset.mov;
      if (j >= 0 && j < vis.length) { const a = ini.ordem.indexOf(vis[i]), z = ini.ordem.indexOf(vis[j]); [ini.ordem[a], ini.ordem[z]] = [ini.ordem[z], ini.ordem[a]]; } }
    montaInicio(); }, true);
  let arr = null;
  tela.addEventListener('dragstart', e => { const el = e.target.closest('[data-w]'); if (!el || !document.body.classList.contains('org')) return; arr = el.dataset.w; el.classList.add('arrastando'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', arr); } catch (_) {} });
  tela.addEventListener('dragover', e => { if (!arr) return; e.preventDefault(); const el = e.target.closest('[data-w]'); tela.querySelectorAll('.alvo').forEach(x => x.classList.remove('alvo')); if (el && el.dataset.w !== arr) el.classList.add('alvo'); });
  tela.addEventListener('drop', e => { if (!arr) return; e.preventDefault(); const el = e.target.closest('[data-w]');
    if (el && el.dataset.w !== arr) { const de = ini.ordem.indexOf(arr), para = ini.ordem.indexOf(el.dataset.w); ini.ordem.splice(de, 1); ini.ordem.splice(para, 0, arr); montaInicio(); } });
  tela.addEventListener('dragend', () => { tela.querySelectorAll('.arrastando,.alvo').forEach(x => x.classList.remove('arrastando', 'alvo')); arr = null; });
  const gal = $('galeria');
  $('ini-add').onclick = () => { $('gal-l').innerHTML = ini.fora.length ? ini.fora.map(id => `<button type="button" data-add="${id}"><b>${ic(NOMES[id][2])} ${NOMES[id][0]}</b><span>${NOMES[id][1]}</span></button>`).join('') : '<p>Todos os widgets já estão no seu Início.</p>'; gal.hidden = false; };
  $('gal-x').onclick = () => gal.hidden = true;
  gal.addEventListener('click', e => { const b = e.target.closest('[data-add]'); if (b) { ini.fora = ini.fora.filter(x => x !== b.dataset.add); ini.ordem = ini.ordem.filter(x => x !== b.dataset.add).concat(b.dataset.add); montaInicio(); gal.hidden = true; } else if (e.target === gal) gal.hidden = true; });
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!gal.hidden) gal.hidden = true; else if (document.body.classList.contains('org')) org(false); });
  $('cam-link').addEventListener('click', abrirSala); $('sala-pilula').addEventListener('click', abrirSala);
  $('at-posts').addEventListener('click', e => { if (document.body.classList.contains('org')) return; e.preventDefault(); location.hash = 'calendario'; });
}

function linha(a, b, cls = ''){ return `<span class="lin"><span>${a}</span><em class="${cls}">${b}</em></span>`; }
async function widgetTeses(){ const el = $('w-teses-l'); if (!el) return; const ls = [];
  try { for (const t of T.TESES_MES) { const x = await T.dadosTese(t), v = T.veredito(x); ls.push(linha(`Tese ${String(x.cfg.numero).padStart(2, '0')} · ${esc(x.cfg.titulo)}`, v.rot, v.cls === 'v-ok' ? 'ok' : v.cls === 'v-bad' ? 'bad' : 'est')); } } catch (_) {}
  try { const {data} = await sb.from('estudos').select('numero,conteudo').order('numero');
    for (const e of (data && data.length ? data : T.EM_ESTUDO)) ls.push(linha(`Tese ${String(e.numero).padStart(2, '0')}${e.conteudo && e.conteudo.titulo ? ' · ' + esc(e.conteudo.titulo) : ''}`, 'Em estudo', 'est')); } catch (_) {}
  el.innerHTML = ls.join('') || '<span class="lin"><span>Nenhuma tese ainda</span><em>—</em></span>'; }
function widgetOp(d){ const el = $('w-op-l'); if (!el) return;
  const an = d.an, anTxt = an && an.publicada ? ['Publicada', 'ok'] : an ? ['Rascunho', 'est'] : ['Não feita', 'bad'];
  el.innerHTML = linha(`Análise de ${ddmm(d.ult)}`, anTxt[0], anTxt[1]) + linha(`Teses de ${curta(d.prox)}`, `${d.nProx} ${d.nProx === 1 ? 'registrada' : 'registradas'} · até 10h`, d.nProx ? '' : 'est')
    + linha(`Placar de ${MES_NOME[+d.hoje.slice(5, 7) - 1]}`, d.doMes.length ? `${d.okMes} de ${d.doMes.length} · ${T.pct(d.okMes, d.doMes.length)}%` : 'sem teses conferidas'); }
function widgetPlacar(d){ const el = $('w-placar'); if (!el) return; const m = MES_NOME[+d.hoje.slice(5, 7) - 1];
  el.querySelector('.w-tit').textContent = `PLACAR DE ${m.toUpperCase()}`;
  el.querySelector('.w-num').textContent = d.doMes.length ? T.pct(d.okMes, d.doMes.length) + '%' : '–';
  el.querySelector('.w-sub').textContent = d.doMes.length ? `${d.okMes} de ${d.doMes.length} teses do pregão certas` : 'Nenhuma tese conferida neste mês ainda.';
  el.querySelector('.w-barras').innerHTML = d.doMes.slice(-12).map(t => `<i class="${t.resultado === 'acertou' ? 'c' : 'e'}" title="${ddmm(t.dia)} · ${t.resultado}"></i>`).join(''); }
async function widgetIbov(){ const el = $('w-ibov'); if (!el) return;
  try { const v = await fetch('dados/ibov/velas_diarias.json', {cache:'no-store'}).then(r => r.json()); const vs = (v.velas || v).slice(-30), u = vs[vs.length - 1], a = vs[vs.length - 2];
    const c = x => x.c ?? x.close, var_ = (c(u) / c(a) - 1) * 100, dia = String(u.t).slice(0, 10);
    el.querySelector('.w-num').textContent = Math.round(c(u)).toLocaleString('pt-BR');
    const s = el.querySelector('.w-sub'); s.textContent = `${var_ >= 0 ? '+' : '−'}${Math.abs(var_).toFixed(2).replace('.', ',')}% no dia ${ddmm(dia)}`; s.classList.toggle('bad', var_ < 0); s.classList.toggle('ok', var_ >= 0);
    const mn = Math.min(...vs.map(c)), mx = Math.max(...vs.map(c)), pts = vs.map((x, i) => `${(i / (vs.length - 1) * 100).toFixed(1)},${(28 - (c(x) - mn) / ((mx - mn) || 1) * 26).toFixed(1)}`).join(' ');
    el.querySelector('polyline').setAttribute('points', pts); el.querySelector('polyline').setAttribute('stroke', var_ >= 0 ? '#2FBF71' : '#E5484D');
  } catch (_) { el.querySelector('.w-sub').textContent = 'Não deu para ler as velas agora.'; } }
let AVISOS = [];
async function carregarAvisos(){ const {data} = await sb.from('avisos').select('*').eq('feito', false).order('criado_em', {ascending:false}).limit(6); AVISOS = data || []; }
function widgetMural(){ const el = $('w-mural-l'); if (!el) return; const cl = {urg:'r', ama:'a', azu:'b', ver:'v', ros:'p'};
  el.innerHTML = AVISOS.length ? AVISOS.slice(0, 3).map(a => `<span class="w-post ${cl[a.cor] || 'a'}">${esc(a.texto)}<small>${esc(prim(T.perfil(a.criado_por)))}</small></span>`).join('') : '<span class="w-sub">Nenhum aviso no mural. Cole um na Sala da Legacy.</span>'; }

/* ================= calendário de posts (tabela posts) ================= */
const ST = {agendado:'Agendado', producao:'Em produção', publicado:'Publicado'};
let POSTS = [], mesV = new Date(), editando = null; mesV.setDate(1);
async function carregarPosts(){ const {data} = await sb.from('posts').select('*').order('dia').order('hora'); POSTS = data || []; }
function desenhaPosts(){ const el = $('at-posts-l'); if (!el) return; const hoje = T.brt().dia;
  const prox = POSTS.filter(p => p.dia >= hoje && p.situacao !== 'publicado').slice(0, 3);
  el.innerHTML = prox.length ? prox.map(p => linha(esc(p.titulo), `${curta(p.dia)}${p.situacao === 'producao' ? ' · produção' : ''}`, p.situacao === 'producao' ? 'est' : '')).join('') : linha('Nada agendado', '—'); }
const isoL = dt => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
function desenhaCal(){ const g = $('cal'), a = mesV.getFullYear(), m = mesV.getMonth(), hoje = T.brt().dia;
  $('cal-mes').textContent = MES_NOME[m][0].toUpperCase() + MES_NOME[m].slice(1) + ' ' + a;
  const ini0 = new Date(a, m, 1 - new Date(a, m, 1).getDay()); let h = DSEM.map(d => `<span class="sem">${d}</span>`).join('');
  for (let k = 0; k < 42; k++) { const dt = new Date(ini0); dt.setDate(ini0.getDate() + k); const d = isoL(dt); if (k === 35 && dt.getMonth() !== m) break;
    const ps = POSTS.filter(p => p.dia === d);
    h += `<div class="dia${dt.getMonth() !== m ? ' fora' : ''}${d === hoje ? ' hoje' : ''}" role="button" tabindex="0" data-dia="${d}" aria-label="${dt.getDate()} de ${MES_NOME[dt.getMonth()]}${ps.length ? ', ' + ps.length + ' post(s)' : ''}"><small>${dt.getDate()}</small>${ps.map(p => `<button type="button" class="pc ${p.situacao}" data-post="${p.id}" title="${esc(p.titulo)} · ${ST[p.situacao]} · ${esc(prim(T.perfil(p.quem)))}">${p.hora ? p.hora.slice(0, 5) + ' ' : ''}${esc(p.titulo)}</button>`).join('')}</div>`; }
  g.innerHTML = h; }
function abrePost(p, dia){ const ff = $('cal-f'); editando = p ? p.id : null; $('cal-f-tit').textContent = p ? 'Editar post' : 'Novo post'; $('cal-f-apagar').style.visibility = p ? 'visible' : 'hidden';
  ff.elements.quem.innerHTML = perfis().map(x => `<option value="${x.id}">${esc(nomeDe(x))}</option>`).join('');
  const v = p ? {t:p.titulo, d:p.dia, h:(p.hora || '').slice(0, 5), tipo:p.tipo, st:p.situacao, quem:p.quem || eu().id, rede:p.rede, canva:p.canva_url} : {t:'', d:dia || T.brt().dia, h:'12:00', tipo:'Leitura da semana', st:'producao', quem:eu().id, rede:'Instagram e LinkedIn'};
  for (const k of ['t', 'd', 'h', 'tipo', 'st', 'quem', 'rede', 'canva']) ff.elements[k].value = v[k] || ''; $('cal-form').hidden = false; ff.elements.t.focus(); }
function prepararCal(){ const fm = $('cal-form'), ff = $('cal-f');
  $('cal').addEventListener('click', e => { const pc = e.target.closest('[data-post]'); if (pc) return abrePost(POSTS.find(p => p.id == pc.dataset.post)); const d = e.target.closest('[data-dia]'); if (d) abrePost(null, d.dataset.dia); });
  $('cal').addEventListener('keydown', e => { const d = e.target.closest('.dia'); if (d && e.target === d && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abrePost(null, d.dataset.dia); } });
  ff.onsubmit = async e => { e.preventDefault(); const v = ff.elements;
    const row = {titulo:v.t.value.trim(), dia:v.d.value, hora:v.h.value || null, tipo:v.tipo.value, situacao:v.st.value, quem:v.quem.value || null, rede:v.rede.value, canva_url:v.canva.value.trim() || null};
    if (row.canva_url && !/^https:\/\/([a-z0-9-]+\.)?canva\.(com|link)\//.test(row.canva_url)) { alert('Cole um link do Canva (Compartilhar › Copiar link).'); return; }
    const r = editando ? await sb.from('posts').update(row).eq('id', editando) : await sb.from('posts').insert(row);
    if (r.error) return alert('Não deu para salvar o post: ' + r.error.message); fm.hidden = true; await carregarPosts(); desenhaCal(); desenhaPosts(); };
  $('cal-f-apagar').onclick = async () => { if (!editando || !confirm('Apagar este post do calendário?')) return; await sb.from('posts').delete().eq('id', editando); fm.hidden = true; await carregarPosts(); desenhaCal(); desenhaPosts(); };
  $('cal-f-x').onclick = () => fm.hidden = true; fm.addEventListener('click', e => { if (e.target === fm) fm.hidden = true; });
  $('cal-novo').onclick = () => abrePost(null);
  $('cal-ant').onclick = () => { mesV.setMonth(mesV.getMonth() - 1); desenhaCal(); };
  $('cal-prox').onclick = () => { mesV.setMonth(mesV.getMonth() + 1); desenhaCal(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && !fm.hidden) fm.hidden = true; }); }

/* ================= indicadores econômicos ================= */
const PAISES = [['BR', 'Brasil'], ['EUA', 'EUA'], ['EUR', 'Zona do euro'], ['ALE', 'Alemanha'], ['RU', 'Reino Unido'], ['JAP', 'Japão'], ['CHN', 'China'], ['CAN', 'Canadá'], ['AUS', 'Austrália'], ['SUI', 'Suíça'], ['NZ', 'Nova Zelândia']];
let AG = null, GLOS = {}, indP = 'hoje', indSel = null, FIL = {paises:PAISES.map(p => p[0]), imp:1, saiu:false};
const salvaFil = () => { sb.from('perfis').update({ind_filtro:FIL}).eq('id', eu().id).then(() => {}); };
const hojeAg = () => T.brt().dia;
const somaD = (d, n) => { const [a, m, dd] = d.split('-').map(Number); return isoL(new Date(a, m - 1, dd + n)); };
const toMin = h => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
const agoraMin = () => T.brt().min;
const jaSaiu = e => e.dia < hojeAg() || (e.dia === hojeAg() && toMin(e.hora) < agoraMin());
const nUm = v => { const m = String(v || '').replace(/\./g, '').match(/-?\d+(?:,\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : null; };
const passa = e => FIL.paises.includes(e.pais) && e.imp >= FIL.imp;
const nomePais = c => (PAISES.find(p => p[0] === c) || [c, c])[1];
const sgBtn = e => { const g = GLOS[e.chave]; if (!g) return ''; return `<button type="button" class="sg" data-sg="${e.chave}" aria-label="O que é ${esc(g.sigla)}">${esc(g.sigla)}</button>`; };
const barras = e => `<span class="im${e.imp === 3 ? ' alta' : ''}" aria-label="importância ${e.imp} de 3">${[1, 2, 3].map(k => `<i class="${k <= e.imp ? 'on' : ''}"></i>`).join('')}</span>`;
const DSEM2 = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const diaLongo = d => { const [a, m, dd] = d.split('-').map(Number), dt = new Date(a, m - 1, dd); return `${DSEM2[dt.getDay()]}, ${dd} de ${MES_NOME[m - 1]}`; };
const horaG = () => { const g = new Date(AG.gerado); return `${String(g.getHours()).padStart(2, '0')}:${String(g.getMinutes()).padStart(2, '0')}`; };
async function carregaAg(){ try { [AG, GLOS] = await Promise.all([fetch('dados/agenda/semana.json', {cache:'no-store'}).then(r => r.json()), fetch('dados/agenda/glossario.json', {cache:'no-store'}).then(r => r.json())]); } catch (_) { AG = null; }
  agenda(); if (!$('p-ind').classList.contains('hide')) desenhaInd(); }
function agenda(){ const l = $('ag-l'), pe = $('ag-pe'); if (!l) return;
  if (!AG) { l.innerHTML = '<li class="ag-vazio">Não deu para carregar a agenda agora.</li>'; return; }
  const hoje = hojeAg(); $('ag-dia').textContent = ddmm(hoje);
  const lista = AG.eventos.filter(e => e.dia === hoje && passa(e)).sort((a, b) => a.hora.localeCompare(b.hora)), min = agoraMin(), prox = lista.find(e => toMin(e.hora) >= min);
  l.innerHTML = lista.length ? lista.map(e => { const t = toMin(e.hora), falta = t - min, eh = e === prox;
    const pq = e.atual ? `<small>saiu ${esc(e.atual)}${e.proj ? ' · proj. ' + esc(e.proj) : ''}</small>` : [e.proj ? 'proj. ' + esc(e.proj) : '', e.ant ? 'ant. ' + esc(e.ant) : ''].filter(Boolean).join(' · ');
    return `<li data-ev="${e.id}" class="${t < min ? 'saiu' : ''}${eh ? ' prox' : ''}" title="${esc(e.nome)} · ${esc(nomePais(e.pais))}"><span class="h">${e.hora}</span><span class="pa${e.pais === 'BR' ? ' br' : ''}">${esc(e.pais)}</span>
      <span class="n"><b>${esc(e.nome)}${sgBtn(e)}</b>${eh && falta <= 120 ? `<span class="q">${falta < 1 ? 'agora' : 'em ' + falta + ' min'}</span>` : e.atual ? pq : pq ? `<small>${pq}</small>` : ''}</span>${barras(e)}</li>`; }).join('')
    : `<li class="ag-vazio">Nada hoje com esse filtro. <button type="button" class="sg" data-abre-filtro="1" style="cursor:pointer">Mudar filtro</button></li>`;
  const px = l.querySelector('.prox'); if (px) requestAnimationFrame(() => { const top = px.getBoundingClientRect().top - l.getBoundingClientRect().top + l.scrollTop; l.scrollTop = Math.max(top + px.offsetHeight - l.clientHeight, top - 34); });
  pe.textContent = `${FIL.paises.length < PAISES.length || FIL.imp > 1 ? 'Com o seu filtro · ' : ''}Robô atualizou às ${horaG()}`; }
function desenhaInd(){ const corpo = $('ind-l'); if (!AG) { corpo.innerHTML = '<tr><td colspan="7">Carregando…</td></tr>'; return; }
  $('ind-pa').innerHTML = `<button type="button" data-pa="todos" aria-pressed="${FIL.paises.length === PAISES.length}">Todos</button>` + PAISES.map(([c, n]) => `<button type="button" data-pa="${c}" aria-pressed="${FIL.paises.includes(c)}" title="${n}">${c}</button>`).join('');
  document.querySelectorAll('.ind-imp [data-imp]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.imp === FIL.imp));
  document.querySelectorAll('.ind-ab [data-p]').forEach(b => b.setAttribute('aria-selected', b.dataset.p === indP));
  $('ind-saiu').checked = FIL.saiu;
  const hoje = hojeAg(), dias = indP === 'semana' ? null : [somaD(hoje, {ontem:-1, hoje:0, amanha:1}[indP])];
  const lista = AG.eventos.filter(e => (!dias || dias.includes(e.dia)) && passa(e) && !(FIL.saiu && jaSaiu(e))).sort((a, b) => (a.dia + a.hora).localeCompare(b.dia + b.hora));
  const prox = AG.eventos.filter(e => !jaSaiu(e) && passa(e)).sort((a, b) => (a.dia + a.hora).localeCompare(b.dia + b.hora))[0];
  let h = '', dAnt = '';
  for (const e of lista) { if (e.dia !== dAnt) { h += `<tr class="d"><td colspan="7">${diaLongo(e.dia)}</td></tr>`; dAnt = e.dia; }
    const a = nUm(e.atual), p = nUm(e.proj), cor = e.atual && a != null && p != null ? (a > p ? ' up' : a < p ? ' dn' : '') : '';
    h += `<tr class="e${jaSaiu(e) ? ' saiu' : ''}${e === prox ? ' prox' : ''}${indSel === e.id ? ' sel' : ''}" data-ev="${e.id}" tabindex="0"><td class="h">${e.hora}</td><td><span class="pa-c${e.pais === 'BR' ? ' br' : ''}" title="${nomePais(e.pais)}">${e.pais}</span></td>
      <td class="ev">${esc(e.nome)}${sgBtn(e)}</td><td>${barras(e)}</td><td class="num ac${cor}">${esc(e.atual || '')}</td><td class="num">${esc(e.proj || '')}</td><td class="num">${esc(e.ant || '')}</td></tr>`; }
  corpo.innerHTML = h || '<tr><td colspan="7" style="color:var(--mut);padding:18px">Nenhum indicador nesse período com esse filtro.</td></tr>';
  if (!indSel || !AG.eventos.some(e => e.id === indSel)) indSel = (prox || lista[0] || {}).id;
  detalhe(); $('ind-pe').textContent = `O robô atualiza às 6h40 e de hora em hora durante o pregão · última vez às ${horaG()} · fontes: IBGE, Banco Central e Forex Factory`; }
function detalhe(){ const box = $('ind-det'), e = AG && AG.eventos.find(x => x.id === indSel);
  document.querySelectorAll('#ind-l tr.e').forEach(t => t.classList.toggle('sel', +t.dataset.ev === indSel));
  if (!e) { box.innerHTML = '<p style="color:var(--mut)">Clique num indicador para ver a expectativa do mercado.</p>'; return; }
  const a = nUm(e.atual), p = nUm(e.proj), saiu = jaSaiu(e), gl = GLOS[e.chave] || {};
  let surp = ''; if (e.atual && a != null && p != null) { const d = +(a - p).toFixed(2); surp = `<p class="surp">Surpresa: <b class="${d > 0 ? 'up' : d < 0 ? 'dn' : ''}">${d > 0 ? '+' : ''}${String(d).replace('.', ',')}</b> em relação ao que o mercado esperava</p>`; }
  else if (!saiu && e.proj) surp = `<p class="surp">Ainda não saiu. O mercado espera <b>${esc(e.proj)}</b>${e.ant ? `, contra ${esc(e.ant)} da última vez` : ''}.</p>`;
  else if (saiu && !e.atual && e.proj) surp = `<p class="surp">Já saiu. O resultado ainda não chegou na nossa fonte; o mercado esperava <b>${esc(e.proj)}</b>.</p>`;
  else if (!e.proj) surp = `<p class="surp">${gl.oque ? esc(gl.oque) : 'Evento sem número previsto.'}</p>`;
  let fx = ''; if (e.faixa) { const mn = nUm(e.faixa.min), mx = nUm(e.faixa.max), pos = v => Math.max(0, Math.min(100, (v - mn) / ((mx - mn) || 1) * 100));
    fx = `<div class="fx"><small style="font-size:11px;font-weight:700;letter-spacing:.8px;color:var(--mut);text-transform:uppercase">Faixa das projeções${e.faixa.resp ? ' · ' + e.faixa.resp + ' instituições' : ''}</small>
      <div class="tr"><i style="left:${pos(p)}%"></i><span style="left:${pos(p)}%">mediana ${esc(e.proj)}</span></div><div class="lim"><span>mín. ${esc(e.faixa.min)}</span><span>máx. ${esc(e.faixa.max)}</span></div>
      <small style="font-size:11.5px;color:var(--mut)">Fonte da expectativa: ${esc(e.faixa.fonte)}</small></div>`; }
  box.innerHTML = `<span class="pa-c${e.pais === 'BR' ? ' br' : ''}">${esc(nomePais(e.pais))}</span> ${barras(e)}
    <h4>${esc(e.nome)}${sgBtn(e)}</h4><div class="meta">${diaLongo(e.dia)} · ${e.hora} (Brasília) · ${esc(gl.quem || e.fonte)}</div>
    <div class="ex-g"><div class="${e.atual ? 'dest' : ''}"><small>Atual</small><b>${esc(e.atual || '—')}</b></div><div class="${!e.atual ? 'dest' : ''}"><small>Projeção</small><b>${esc(e.proj || '—')}</b></div><div><small>Anterior</small><b>${esc(e.ant || '—')}</b></div></div>
    ${surp}${fx}${e.detalhe && e.detalhe !== e.nome ? `<p class="surp" style="margin-top:8px">Nome original: ${esc(e.detalhe)} · fonte: ${esc(e.fonte)}</p>` : ''}`; }
function prepararInd(){
  const glos = $('glos'), fpop = $('fpop');
  function abreGlos(chave, el){ const g = GLOS[chave]; if (!g) return; const r = el.getBoundingClientRect();
    glos.innerHTML = `<header><div><small>${esc(g.sigla)}</small><b>${esc(g.nome)}</b></div><button type="button" class="x-b" data-fecha aria-label="Fechar">×</button></header>
      <p><em>O que é</em>${esc(g.oque)}</p><p><em>Por que mexe com o mercado</em>${esc(g.importa)}</p><div class="rod"><span><b>Quem divulga:</b> ${esc(g.quem)}</span></div><div class="rod" style="margin-top:4px"><span><b>Quando:</b> ${esc(g.freq)}</span></div>`;
    glos.hidden = false; const w = glos.offsetWidth, hh = glos.offsetHeight;
    glos.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.left)) + 'px'; glos.style.top = (r.bottom + hh + 8 < innerHeight ? r.bottom + 6 : Math.max(12, r.top - hh - 6)) + 'px';
    glos.querySelector('[data-fecha]').focus(); glos.dataset.de = chave; glos._volta = el; }
  const fechaGlos = () => { if (glos.hidden) return; glos.hidden = true; glos._volta && glos._volta.focus(); };
  document.addEventListener('click', e => { const sg = e.target.closest('[data-sg]');
    if (sg) { e.preventDefault(); e.stopPropagation(); if (!glos.hidden && glos.dataset.de === sg.dataset.sg) fechaGlos(); else abreGlos(sg.dataset.sg, sg); return; }
    if (e.target.closest('[data-fecha]')) { fechaGlos(); return; }
    if (!glos.hidden && !glos.contains(e.target)) glos.hidden = true;
    if (!fpop.hidden && !fpop.contains(e.target) && !e.target.closest('#ag-filtro')) fpop.hidden = true; }, true);
  function abreFiltro(el){ const r = el.getBoundingClientRect();
    fpop.innerHTML = `<header style="display:flex;justify-content:space-between;align-items:center"><h4>O que aparece nos indicadores</h4><button type="button" class="x-b" data-ffecha aria-label="Fechar">×</button></header>
      <small>Países</small><div class="chp">${PAISES.map(([c, n]) => `<button type="button" data-fpa="${c}" aria-pressed="${FIL.paises.includes(c)}" title="${n}">${c}</button>`).join('')}</div>
      <small>Importância</small><div class="chp">${[[1, 'Todas'], [2, 'Média e alta'], [3, 'Só alta']].map(([v, t]) => `<button type="button" data-fimp="${v}" aria-pressed="${FIL.imp === v}">${t}</button>`).join('')}</div>
      <small>Atalhos</small><div class="chp"><button type="button" data-fat="br">Só Brasil</button><button type="button" data-fat="br-eua">Brasil e EUA</button><button type="button" data-fat="todos">Todos os países</button></div>`;
    fpop.hidden = false; const w = fpop.offsetWidth; fpop.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.right - w)) + 'px'; fpop.style.top = Math.min(innerHeight - fpop.offsetHeight - 12, r.bottom + 6) + 'px';
    fpop.querySelector('button').focus(); }
  fpop.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ffecha != null) { fpop.hidden = true; $('ag-filtro').focus(); return; }
    if (b.dataset.fpa) { const c = b.dataset.fpa; FIL.paises = FIL.paises.includes(c) ? FIL.paises.filter(x => x !== c) : [...FIL.paises, c]; }
    if (b.dataset.fimp) FIL.imp = +b.dataset.fimp;
    if (b.dataset.fat) FIL.paises = {br:['BR'], 'br-eua':['BR', 'EUA'], todos:PAISES.map(p => p[0])}[b.dataset.fat];
    salvaFil(); abreFiltro($('ag-filtro')); agenda(); });
  $('ag-filtro').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (document.body.classList.contains('org')) return; fpop.hidden ? abreFiltro(e.currentTarget) : (fpop.hidden = true); });
  $('ag-l').addEventListener('click', e => { if (e.target.closest('[data-abre-filtro]')) { e.stopPropagation(); abreFiltro($('ag-filtro')); return; }
    const li = e.target.closest('[data-ev]'); if (!li || document.body.classList.contains('org')) return; indSel = +li.dataset.ev; indP = 'hoje'; location.hash = 'indicadores'; });
  addEventListener('keydown', e => { if (e.key === 'Escape') { if (!glos.hidden) fechaGlos(); else if (!fpop.hidden) { fpop.hidden = true; $('ag-filtro').focus(); } } });
  document.querySelector('.ind-ab').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { indP = b.dataset.p; desenhaInd(); } });
  $('ind-pa').addEventListener('click', e => { const b = e.target.closest('[data-pa]'); if (!b) return; const c = b.dataset.pa;
    FIL.paises = c === 'todos' ? (FIL.paises.length === PAISES.length ? ['BR'] : PAISES.map(p => p[0])) : FIL.paises.includes(c) ? FIL.paises.filter(x => x !== c) : [...FIL.paises, c]; salvaFil(); desenhaInd(); agenda(); });
  document.querySelector('.ind-imp').addEventListener('click', e => { const b = e.target.closest('[data-imp]'); if (b) { FIL.imp = +b.dataset.imp; salvaFil(); desenhaInd(); agenda(); } });
  $('ind-saiu').onchange = e => { FIL.saiu = e.target.checked; salvaFil(); desenhaInd(); };
  const selInd = tr => { if (!tr) return; indSel = +tr.dataset.ev; detalhe(); };
  $('ind-l').addEventListener('click', e => selInd(e.target.closest('tr.e')));
  $('ind-l').addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('tr.e')) { e.preventDefault(); selInd(e.target); } });
}

/* ================= ligação com o team ================= */
let pronto = false;
function preparar(){ if (pronto) return; pronto = true;
  ini = eu().inicio && eu().inicio.ordem ? JSON.parse(JSON.stringify(eu().inicio)) : JSON.parse(JSON.stringify(PADRAO));
  if (eu().ind_filtro && Array.isArray(eu().ind_filtro.paises)) FIL = {...FIL, ...eu().ind_filtro};
  hidrataIcones(); prepararOrganizar(); prepararCal(); prepararInd(); montaInicio();
  iniciarPresenca(); carregaAg(); setInterval(() => { agenda(); if (!$('p-ind').classList.contains('hide')) desenhaInd(); }, 60000); setInterval(carregaAg, 15 * 60000);
  if (!eu().boneco) abrirPersonagem(); else chegar(lePres() ? 'ja' : 'vazia'); }
window.INICIO = {
  async montar(d){ preparar(); widgetOp(d); widgetPlacar(d); widgetTeses(); widgetIbov(); widgetSala(); pilulaSala();
    await Promise.all([carregarPosts(), carregarAvisos()]); desenhaPosts(); widgetMural(); agenda(); },
  aba(t){ abaAtual = t; track(); },
  async indicadores(){ preparar(); if (!AG) await carregaAg(); desenhaInd(); },
  async calendario(){ preparar(); await carregarPosts(); desenhaCal(); }
};
// o team pode ter terminado de carregar antes deste arquivo: completa o que ficou pendente
if (window.__abaTeam) abaAtual = window.__abaTeam;
if (window.__inicioDados && !document.getElementById('p-inicio').classList.contains('hide')) INICIO.montar(window.__inicioDados);
if (window.__abrirDepois) INICIO[window.__abrirDepois === 'indicadores' ? 'indicadores' : 'calendario']();
})();
