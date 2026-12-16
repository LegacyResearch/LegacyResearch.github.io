// Seção "Agora" da página inicial: lê os mesmos dados das outras páginas e mostra o resumo de cada uma.
(function () {
const SB_URL = 'https://dggwdkssypuamjyshkmg.supabase.co', SB_KEY = 'sb_publishable_hoCFkymJ7dZGhBarLBmDpw_CgXGxl8i';
const BASES = ['', 'https://legacyresearch.github.io/', 'https://raw.githubusercontent.com/LegacyResearch/LegacyResearch.github.io/main/'];
async function arq(c){ for (const b of BASES) { try { const r = await fetch(b + c + (c.includes('?') ? '&' : '?') + 'v=' + Date.now(), {cache:'no-store'}); if (r.ok) return r.text(); } catch (e) {} } throw new Error(c); }
async function sb(q){ const r = await fetch(`${SB_URL}/rest/v1/${q}`, {headers:{apikey:SB_KEY}}); if (!r.ok) throw new Error(r.status); return r.json(); }
const $ = id => document.getElementById(id);
const br = (n, c = 0) => n.toLocaleString('pt-BR', {minimumFractionDigits:c, maximumFractionDigits:c});
const pct = (n, c = 1) => (n > 0 ? '+' : '') + br(n * 100, c) + '%';
const dBR = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const corDe = v => Math.abs(v) < 1e-9 ? 'neutro' : v > 0 ? 'sobe' : 'desce';

// ---------- Análise operacional: Ibovespa + a última análise publicada ----------
arq('dados/ibov/velas_diarias.json').then(t => {
  const v = JSON.parse(t).velas, u = v[v.length - 1], a = v[v.length - 2], var1 = u.c / a.c - 1;
  $('ag-an-n').textContent = br(u.c); $('ag-an-v').textContent = pct(var1, 2) + ' no dia'; $('ag-an-v').className = corDe(var1);
  const ult = v.slice(-40).map(x => x.c), mn = Math.min(...ult), mx = Math.max(...ult);
  const pts = ult.map((c, i) => `${(i / (ult.length - 1) * 300).toFixed(1)},${(56 - (c - mn) / (mx - mn || 1) * 52).toFixed(1)}`).join(' ');
  const cor = ult[ult.length - 1] >= ult[0] ? '#2FBF71' : '#E5484D';
  $('ag-an-s').innerHTML = `<polyline points="${pts}" fill="none" stroke="${cor}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>`;
  $('ag-an-s').setAttribute('aria-label', 'Ibovespa nos últimos 40 pregões');
  $('ag-an-t').textContent = 'Ibovespa no pregão de ' + dBR(u.t);
  $('ag-at').textContent = 'Dados atualizados sozinhos pelo GitHub Actions. Último pregão: ' + dBR(u.t) + '.';
}).catch(() => { $('ag-an-t').textContent = 'Ibovespa'; });
sb('analises?select=dia,paginas&publicada=eq.true&order=dia.desc&limit=1').then(([a]) => {
  if (!a) throw 0; const p = (a.paginas || []).find(x => x.tipo === 'texto' && (x.texto || []).length) || a.paginas[0];
  $('ag-an-t').textContent = (p.titulo || 'Análise de ' + dBR(a.dia));
  $('ag-an-x').textContent = (p.texto || [p.legenda || '']).join(' ');
}).catch(() => { $('ag-an-x').textContent = 'A leitura da equipe sobre o pregão, com o gráfico em velas e o que esperamos para o próximo dia.'; });

// ---------- Tese em andamento (estudo longo): como estaria a regra hoje ----------
Promise.all([arq('dados/teses/ouroboros/config.json'), arq('dados/teses/ouroboros/placar.csv')]).then(([c, csv]) => {
  const cfg = JSON.parse(c), ls = csv.trim().split('\n').slice(1).map(l => l.split(',')), u = ls[ls.length - 1];
  const z = cfg.marco_zero, ibovUsd = (+u[1] / +u[2]) / (z.ibov / z.usd) - 1, ndx = +u[3] / z.nasdaq - 1, dol = +u[2], alvo = cfg.regras.usd_alvo || z.usd;
  $('ag-te-t').textContent = cfg.titulo;
  const m = Math.max(Math.abs(ibovUsd), Math.abs(ndx), .01);
  const barra = (nome, v) => `<div class="l"><span>${nome}</span><span class="b"><i style="${v >= 0 ? 'left:50%' : 'right:50%'};width:${Math.abs(v) / m * 50}%;background:${v >= 0 ? '#2FBF71' : '#E5484D'}"></i></span><b class="${corDe(v)}">${pct(v)}</b></div>`;
  $('ag-te-d').innerHTML = barra('Ibovespa em US$', ibovUsd) + barra('Nasdaq', ndx) +
    `<div class="l"><span>Dólar</span><span style="font-size:12px;color:var(--mut)">precisa ficar abaixo de R$ ${br(alvo, 2)}</span><b class="${dol < alvo ? 'sobe' : 'desce'}">R$ ${br(dol, 2)}</b></div>`;
  const ok = (ibovUsd > ndx) + (dol < alvo), fim = cfg.fim, dias = Math.max(0, Math.ceil((new Date(fim + 'T18:00:00-03:00') - Date.now()) / 864e5));
  $('ag-te-x').textContent = `Desde o marco zero (${dBR(z.data)}). Se acabasse hoje: ${ok === 2 ? 'acertou' : ok === 1 ? 'parcial' : 'errou'}. Faltam ${dias} dias para a conferência, em ${dBR(fim)}/${fim.slice(0, 4)}.`;
}).catch(() => { $('ag-te-t').textContent = 'Teses'; $('ag-te-x').textContent = 'Estudos longos, com regra, prazo e placar que atualiza sozinho.'; });

// ---------- Focus: IPCA esperado + a leitura da semana ----------
Promise.all([arq('dados/focus.csv'), arq('dados/analises.json').catch(() => '[]')]).then(([csv, lj]) => {
  const ls = csv.trim().split('\n'), col = ls.shift().split(','), ix = k => col.indexOf(k);
  const L = ls.map(l => l.split(',')).filter(c => c[ix('Indicador')] === 'IPCA');
  const hoje = new Date(), ano = String(hoje.getMonth() >= 10 ? hoje.getFullYear() + 1 : hoje.getFullYear());
  const s = L.filter(c => c[ix('DataReferencia')] === ano).sort((a, b) => a[ix('Data')] < b[ix('Data')] ? -1 : 1);
  const u = s[s.length - 1], lim = new Date(new Date(u[ix('Data')]) - 7 * 864e5).toISOString().slice(0, 10);
  const antes = s.filter(c => c[ix('Data')] <= lim).pop(), med = +u[ix('Mediana')];
  $('ag-fo-t').textContent = `Inflação esperada para ${ano} (IPCA)`;
  $('ag-fo-n').textContent = br(med, 2) + '%';
  if (antes) { const d = med - +antes[ix('Mediana')]; $('ag-fo-v').textContent = Math.abs(d) < .005 ? 'igual à semana passada' : (d > 0 ? '▲ ' : '▼ ') + br(Math.abs(d), 2) + ' p.p. na semana'; $('ag-fo-v').className = Math.abs(d) < .005 ? 'neutro' : d > 0 ? 'desce' : 'sobe'; }
  const lt = JSON.parse(lj).filter(a => a && a.texto).sort((a, b) => a.data < b.data ? 1 : -1)[0];
  $('ag-fo-x').textContent = lt ? `Leitura da semana (Focus de ${dBR(lt.data)}): ${lt.texto}` : 'Mediana do Boletim Focus, do Banco Central.';
}).catch(() => { $('ag-fo-t').textContent = 'Boletim Focus'; });

// ---------- faixa do placar ----------
sb('teses?select=dia,resultado&resultado=not.is.null').then(T => {
  if (!T.length) { $('ag-pl-t').textContent = 'As primeiras teses do pregão aparecem aqui depois de conferidas.'; return; }
  const ok = T.filter(t => t.resultado === 'acertou').length, dias = new Set(T.map(t => t.dia)).size;
  $('ag-pl-t').innerHTML = `<b style="color:var(--text)">${br(ok / T.length * 100, 0)}% de acerto</b> em ${T.length} ${T.length === 1 ? 'tese conferida' : 'teses conferidas'}, ${dias} ${dias === 1 ? 'pregão' : 'pregões'}. Todas registradas antes das 10h.`;
}).catch(() => { $('ag-pl-t').textContent = 'Todas as teses do pregão, com data, regra e resultado.'; });
})();
