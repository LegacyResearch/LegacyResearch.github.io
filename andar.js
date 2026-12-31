(() => {
const T = THREE, $ = id => document.getElementById(id), calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// nomes e funções mudados pelo Danyel ficam só neste navegador
const CH = 'legacy-andar-agentes'; let mud = {};
try { mud = JSON.parse(localStorage.getItem(CH)) || {}; } catch (_) {}
const nome = s => mud[s.id]?.nome || s.nome, faz = s => mud[s.id]?.faz || s.faz;
const guarda = () => { try { localStorage.setItem(CH, JSON.stringify(mud)); } catch (_) {} };

/* ---- cena ---- */
T.ColorManagement.legacyMode = false;   // cores fiéis às escolhidas em salas.js
const cena = $('cena'), ren = new T.WebGLRenderer({antialias:true, alpha:true});
ren.setPixelRatio(Math.min(2, devicePixelRatio)); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
ren.outputEncoding = T.sRGBEncoding; ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.25; cena.prepend(ren.domElement);
const S = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, .1, 300);
const NC = 5, W = 6.5 * NC, D = 13.4, LC = W / NC, FF = 5.3, ZC = 1.4;   // largura, fundo, largura da sala, fundo da sala, meio corredor
let giro = Math.PI / 4, zoomM = 1; const foco = new T.Vector3(), alvoF = new T.Vector3(0, .3, 0); let meia = 11, alvoM = 11;
S.add(new T.HemisphereLight(0x9fb4ff, 0x1a2233, 1.5));
const sol = new T.DirectionalLight(0xdfe7ff, 1.5); sol.position.set(-8, 18, 12); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0005;
Object.assign(sol.shadow.camera, {left:-23, right:23, top:17, bottom:-17}); S.add(sol);
const mat = (c, o = {}) => new T.MeshStandardMaterial({color:c, roughness:.8, metalness:.05, ...o}), lum = c => new T.MeshBasicMaterial({color:c});
const add = (geo, m, x, y, z, pai) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = !m.isMeshBasicMaterial && !m.transparent; pai.add(o); return o; };
const caixa = (w, h, d, m, x, y, z, pai = S) => add(new T.BoxGeometry(w, h, d), m, x, y, z, pai);
const cil = (a, b, h, m, x, y, z, pai = S, n = 20) => add(new T.CylinderGeometry(a, b, h, n), m, x, y, z, pai);
const tex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; };
const halo = tex(128, 128, g => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,.8)'); r.addColorStop(.4, 'rgba(255,255,255,.22)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
const luzChao = (cor, w, d, x, z, op, pai = S) => { const o = add(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({map:halo, color:cor, transparent:true, opacity:op, blending:T.AdditiveBlending, depthWrite:false}), x, .035, z, pai); o.rotation.x = -Math.PI / 2; return o; };
const neon = lum(0x4DA3FF), madeira = mat('#C8B79B', {roughness:.6}), escuro = mat('#0D1015', {roughness:.4, metalness:.4}), aco = mat('#9AA4B2', {roughness:.3, metalness:.8}), estofo = mat('#26324A');
const vidro = new T.MeshPhysicalMaterial({color:0x9cc4ff, transparent:true, opacity:.1, roughness:.05, depthWrite:false});

/* ---- andar: piso, paredes, corredor ---- */
const A = new T.Group(); S.add(A);
caixa(W, .3, D, mat('#1A202A', {roughness:.6}), 0, -.15, 0, A);
caixa(W, 3, .25, mat('#121720'), 0, 1.5, -D / 2 - .12, A); caixa(.25, 3, D, mat('#10141C'), -W / 2 - .12, 1.5, 0, A);
caixa(W, .05, .05, neon, 0, 2.97, -D / 2 + .03, A); caixa(.05, .05, D, neon, -W / 2 + .03, 2.97, 0, A);
caixa(W, .02, 1.5, mat('#1B2A4A', {roughness:1}), 0, .012, 0, A); for (const z of [-.76, .76]) caixa(W, .025, .05, neon, 0, .014, z, A);
const painel = (x1, z1, x2, z2) => { const w = Math.abs(x2 - x1) || .04, d = Math.abs(z2 - z1) || .04, x = (x1 + x2) / 2, z = (z1 + z2) / 2;
  caixa(w, 2, d, vidro, x, 1, z, A).userData.vidro = 1; const l = lum(0x5C86C8); caixa(w, .035, d, l, x, 2, z, A); caixa(w, .025, d, l, x, .015, z, A); };
for (const z of [-ZC, ZC]) for (let c = 0; c < NC; c++) { const x0 = -W / 2 + c * LC, m = x0 + LC / 2; painel(x0, z, m - .85, z); painel(m + .85, z, x0 + LC, z); }
for (let c = 1; c < NC; c++) { const x = -W / 2 + c * LC; painel(x, -D / 2, x, -ZC); painel(x, ZC, x, D / 2); }

/* ---- elevador no fim do corredor ---- */
const EX = -W / 2, el = new T.Group(); el.position.set(EX, 0, 0); A.add(el);
caixa(.16, 2.7, 2.1, escuro, .02, 1.35, 0, el); const pE = caixa(.06, 2.3, .82, aco, .12, 1.18, -.42, el), pD = caixa(.06, 2.3, .82, aco, .12, 1.18, .42, el);
caixa(.08, 2.42, .05, neon, .14, 1.2, -.9, el); caixa(.08, 2.42, .05, neon, .14, 1.2, .9, el); caixa(.08, .05, 1.85, neon, .14, 2.42, 0, el);
el.traverse(o => o.userData.elev = 1); luzChao('#4DA3FF', 4, 4, EX + 1, 0, .5, A);

/* ---- telas de cada sala: desenhos sem número, são só exemplo ---- */
const DES = {
 linha(g, c){ g.beginPath(); for (let i = 0; i < 12; i++) g.lineTo(40 + i * 42, 210 - i * 6 - Math.sin(i * 1.1) * 34); g.stroke(); g.strokeStyle = '#5E6875'; g.setLineDash([10, 10]); g.beginPath(); g.moveTo(40, 170); g.lineTo(505, 170); g.stroke(); },
 mapa(g, c){ g.lineWidth = 3; g.beginPath(); g.arc(270, 175, 88, 0, 7); g.stroke(); for (const r of [30, 62]) { g.beginPath(); g.ellipse(270, 175, r, 88, 0, 0, 7); g.stroke(); } for (const y of [130, 175, 220]) { const k = Math.sqrt(88 * 88 - (y - 175) ** 2); g.beginPath(); g.moveTo(270 - k, y); g.lineTo(270 + k, y); g.stroke(); } },
 barras(g, c){ [70, 110, 92, 140, 120, 165].forEach((h, i) => { g.globalAlpha = .5 + i * .1; g.fillRect(60 + i * 75, 262 - h, 48, h); }); },
 rede(g, c){ const p = [[90, 110], [90, 180], [90, 250], [270, 95], [270, 180], [270, 262], [450, 145], [450, 220]]; g.lineWidth = 2; g.globalAlpha = .5; p.forEach((a, i) => p.forEach((b, j) => { if (b[0] - a[0] === 180) { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } })); g.globalAlpha = 1; p.forEach(a => { g.beginPath(); g.arc(...a, 13, 0, 7); g.fill(); }); },
 fios(g, c){ const p = [[60, 95], [225, 120], [400, 90], [120, 205], [330, 210]]; p.forEach((a, i) => { g.fillStyle = ['#F5D77A', '#F4F6F8', '#9CC7FF', '#9EE6B8', '#F4F6F8'][i]; g.fillRect(...a, 84, 58); }); g.lineWidth = 4; g.beginPath(); for (const i of [0, 1, 2, 4, 3]) g.lineTo(p[i][0] + 42, p[i][1] + 8); g.stroke(); },
 velas(g, c){ [150, 172, 140, 120, 150, 118, 96, 126, 104].forEach((y, i) => { const s = i % 3 !== 1; g.fillStyle = g.strokeStyle = s ? c : '#E5686C'; g.lineWidth = 3; const x = 50 + i * 52; g.beginPath(); g.moveTo(x + 13, y - 22); g.lineTo(x + 13, y + 92); g.stroke(); g.fillRect(x, y, 26, 62); }); },
 codigo(g, c){ [[0, 180], [30, 260], [30, 150], [60, 220], [60, 120], [30, 90]].forEach(([x, w], i) => { g.fillStyle = i % 2 ? '#5E7CA8' : c; g.fillRect(50 + x, 92 + i * 30, w, 13); }); },
 jornal(g, c){ g.fillStyle = c; g.fillRect(40, 84, 460, 44); g.fillStyle = '#fff'; g.font = '700 26px Inter'; g.fillText('HOJE', 54, 115); g.fillStyle = '#C9D0D8'; for (let i = 0; i < 4; i++) { g.fillRect(40, 150 + i * 32, 220, 14); g.fillRect(290, 150 + i * 32, 150 + (i % 2) * 50, 14); } },
 moeda(g, c){ g.lineWidth = 9; g.beginPath(); g.arc(150, 176, 76, 0, 7); g.stroke(); g.font = '700 96px Inter'; g.textAlign = 'center'; g.fillText('B', 150, 211); g.textAlign = 'left'; g.lineWidth = 6; g.beginPath(); [230, 190, 214, 150, 176, 120].forEach((y, i) => g.lineTo(270 + i * 44, y)); g.stroke(); },
 pauta(g, c){ g.fillStyle = '#C9D0D8'; [300, 380, 250].forEach((w, i) => { g.strokeStyle = '#4DA3FF'; g.lineWidth = 4; g.strokeRect(50, 100 + i * 52, 26, 26); g.fillRect(96, 106 + i * 52, w, 14); }); }};
const telas = {};
const telaDe = s => tex(540, 300, (g, w, h) => { g.fillStyle = '#060A12'; g.fillRect(0, 0, w, h); if (!s.ligada) return; g.fillStyle = '#F4F6F8'; g.font = '700 36px "Space Grotesk",Inter,sans-serif'; g.fillText(nome(s), 34, 54, 470); g.fillStyle = g.strokeStyle = s.cor; g.lineWidth = 6; g.lineJoin = 'round'; DES[s.tela](g, s.cor); });

/* ---- Natal: de 1º de dezembro a 6 de janeiro, igual à sala do time ---- */
const NATAL = (() => { const d = new Date(), m = d.getMonth(); return m === 11 || (m === 0 && d.getDate() <= 6); })(), luzes = []; let neve = null;
const verm = mat('#D8262E'), nevado = mat('#F4F6F8', {roughness:.95}), CL = [0xFF4D55, 0xFFC94D, 0x4DA3FF, 0x3DDC84];
const gorro = cab => { if (!NATAL) return; const g = new T.Group(); g.position.y = .22; g.rotation.x = -.1; cab.add(g); const a = add(new T.TorusGeometry(.23, .055, 10, 24), nevado, 0, 0, 0, g); a.rotation.x = Math.PI / 2; add(new T.CylinderGeometry(.1, .24, .22, 18), verm, 0, .11, 0, g); const p = add(new T.CylinderGeometry(.03, .1, .24, 14), verm, .1, .24, 0, g); p.rotation.z = -.95; add(new T.SphereGeometry(.07, 12, 10), nevado, .22, .29, 0, g); };
const luzinhas = (pts, r, pai) => CL.forEach((c, k) => { const l = pts.filter((_, i) => i % 4 === k), im = new T.InstancedMesh(new T.SphereGeometry(r, 8, 6), lum(c), l.length), o = new T.Object3D(); l.forEach((p, i) => { o.position.set(...p); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.frustumCulled = false; im.raycast = () => {}; pai.add(im); luzes.push({m:im.material, c:new T.Color(c), k}); });
const varal = (a, b, vaos, r, pai) => { const p = []; for (let i = 0; i <= vaos * 8; i++) { const t = i / vaos / 8, f = t * vaos % 1; p.push([a[0] + (b[0] - a[0]) * t, a[1] - .9 * f * (1 - f), a[2] + (b[2] - a[2]) * t]); } luzinhas(p, r, pai); };
const pinheiro = (x, z, h, pai) => { const g = new T.Group(); g.position.set(x, 0, z); pai.add(g); cil(h * .05, h * .06, h * .2, mat('#5B4030'), 0, h * .1, 0, g, 10); for (const [b, a, r] of [[.14, .42, .33], [.36, .38, .26], [.56, .32, .19], [.74, .26, .12]]) add(new T.ConeGeometry(r * h, a * h, 14), mat('#1F7A4A', {flatShading:true}), 0, (b + a / 2) * h, 0, g);
  const p = []; for (let i = 0; i < 44; i++) { const t = i / 43, y = (.2 + t * .7) * h, r = (1 - t) * .3 * h, a = t * 34; p.push([Math.cos(a) * r, y, Math.sin(a) * r]); } luzinhas(p, .018 * h, g); add(new T.OctahedronGeometry(.07 * h), lum(0xFFC93C), 0, h * 1.03, 0, g); };
if (NATAL) { varal([-W / 2 + .2, 2.9, -D / 2 + .15], [W / 2, 2.9, -D / 2 + .15], 13, .07, A); varal([-W / 2 + .15, 2.9, -D / 2 + .2], [-W / 2 + .15, 2.9, D / 2], 5, .07, A); caixa(W + .3, .16, .4, nevado, 0, 3.06, -D / 2 - .12, A); caixa(.4, .16, D, nevado, -W / 2 - .12, 3.06, 0, A); pinheiro(W / 2 - 1, 0, 2.5, A); }

/* ---- robozinhos ---- */
const branco = mat('#E8EDF5', {roughness:.35}), visor = mat('#05080F', {roughness:.15, metalness:.4});
function robo(cor){ const g = new T.Group(), c = new T.Group(); g.add(c); const cm = mat(cor, {roughness:.45}), l = lum(0x8FC7FF);
  add(new T.CapsuleGeometry(.27, .26, 6, 16), cm, 0, .72, 0, c); cil(.2, .1, .2, branco, 0, .34, 0, c);
  const cab = new T.Group(); cab.position.y = 1.36; c.add(cab); const cr = add(new T.SphereGeometry(.31, 24, 18), branco, 0, 0, 0, cab); cr.scale.set(1.1, .9, 1);
  const v = add(new T.SphereGeometry(.27, 24, 16), visor, 0, 0, .09, cab); v.scale.set(1, .68, .92);
  const olhos = [-1, 1].map(s => { const o = add(new T.SphereGeometry(.05, 10, 8), l, s * .1, .01, .32, cab); o.scale.z = .5; return o; });
  cil(.012, .012, .2, aco, 0, .36, 0, cab); add(new T.SphereGeometry(.05, 10, 8), lum(cor), 0, .48, 0, cab);
  gorro(cab);
  const br = [-1, 1].map(s => { const b = new T.Group(); b.position.set(s * .33, .88, 0); c.add(b); add(new T.CapsuleGeometry(.065, .24, 4, 10), branco, 0, -.17, 0, b); add(new T.SphereGeometry(.08, 10, 8), cm, 0, -.36, 0, b); return b; });
  const folha = caixa(.3, .02, .38, lum(0xffffff), 0, .72, .46, c); folha.visible = false;
  luzChao(cor, 1.3, 1.3, 0, 0, .8, g); return {g, c, cab, br, olhos, folha}; }

/* ---- montar cada sala ---- */
const AG = [], piscas = []; let globo, holo, moeda;
const racks = (g, x, z) => { caixa(.8, 2, .7, escuro, x, 1, z, g); for (let i = 0; i < 7; i++) { caixa(.66, .16, .02, mat('#1C2431'), x, .3 + i * .25, z + .36, g); for (let k = 0; k < 3; k++) piscas.push(caixa(.05, .05, .02, lum(k ? 0x4DA3FF : 0x9D7BFF), x - .22 + k * .12, .3 + i * .25, z + .38, g)); } };
const planta = (g, x, z) => { cil(.2, .15, .4, branco, x, .2, z, g); for (const [a, y, b, r] of [[0, .72, 0, .36], [.15, .98, -.08, .25], [-.14, .92, .1, .22]]) add(new T.IcosahedronGeometry(r, 0), mat('#2E7D5B', {flatShading:true}), x + a, y, z + b, g); };
const mesaDe = (g, x, z, map) => { caixa(1.9, .06, .85, madeira, x, .88, z, g); for (const d of [-.88, .88]) caixa(.05, .86, .75, aco, x + d, .43, z, g);
  caixa(1.05, .62, .05, escuro, x, 1.34, z - .26, g); add(new T.PlaneGeometry(.98, .55), new T.MeshBasicMaterial({map}), x, 1.34, z - .23, g); caixa(.6, .03, .2, escuro, x, .925, z + .16, g); };
const extra = {
 brasil(g){ planta(g, 2.6, 1.9); caixa(.9, 1.1, .4, mat('#1C232E'), 2.5, .55, -1.9, g); for (let i = 0; i < 6; i++) caixa(.09, .3, .24, mat(['#2FBF71', '#F5D77A', '#4DA3FF'][i % 3]), 2.18 + i * .12, 1.25, -1.9, g); },
 mundo(g){ cil(.32, .4, .5, escuro, 2.2, .25, -.2, g); globo = add(new T.SphereGeometry(.62, 24, 16), mat('#1D4E9E', {roughness:.4}), 2.2, 1.3, -.2, g); add(new T.SphereGeometry(.64, 12, 8), new T.MeshBasicMaterial({color:0x8FC7FF, wireframe:true, transparent:true, opacity:.45}), 0, 0, 0, globo); },
 commod(g){ for (const [x, z, y] of [[2.1, -1.5, 0], [2.7, -1.2, 0], [2.35, -.75, 0]]) { cil(.27, .27, .76, mat('#20304F', {metalness:.3}), x, .38, z, g); for (const h of [.2, .56]) cil(.28, .28, .04, mat('#E9A23B'), x, h, z, g); }
   const ouro = mat('#F2B93B', {metalness:.6, roughness:.3, emissive:0x5a3c00}); for (const [x, y, z] of [[0, 0, 0], [.34, 0, 0], [.17, .13, 0]]) caixa(.3, .12, .5, ouro, 1.9 + x, .08 + y, 1.3, g); },
 cripto(g){ const m = mat('#F2B93B', {metalness:.6, roughness:.3, emissive:0x4a3200}); for (const [x, z, n] of [[2, -1.7, 5], [2.6, -1.3, 8], [2.05, -1, 3]]) for (let i = 0; i < n; i++) cil(.24, .24, .07, m, x, .06 + i * .085, z, g, 22); racks(g, 2.65, 1.2);
   const e = new T.Group(); e.position.set(1.3, 1.5, 1.1); g.add(e); const c = cil(.5, .5, .09, m, 0, 0, 0, e, 32); c.rotation.x = Math.PI / 2; moeda = e; cil(.2, .3, .7, escuro, 1.3, .35, 1.1, g); },
 noticias(g, t){ mesaDe(g, 1.7, -.6, t); caixa(.75, .5, .55, mat('#E8EDF5'), 2.4, .7, 1.7, g); caixa(.9, .45, .7, escuro, 2.4, .22, 1.7, g); caixa(.5, .02, .4, lum(0xffffff), 2.4, .97, 1.75, g);
   caixa(1, .3, .08, lum(0x5B3FE0), 1.6, 2.35, -FF / 2 + .3, g); add(new T.PlaneGeometry(.9, .24), new T.MeshBasicMaterial({map:tex(256, 68, k => { k.fillStyle = '#4A33C4'; k.fillRect(0, 0, 256, 68); k.fillStyle = '#fff'; k.font = '700 44px Inter,sans-serif'; k.textAlign = 'center'; k.fillText('NO AR', 128, 50); })}), 1.6, 2.35, -FF / 2 + .35, g); cil(.03, .03, 2.2, aco, 1.6, 1.1, -FF / 2 + .3, g, 8); },
 ia(g){ racks(g, 2.65, -2.1); racks(g, 1.8, -2.1); racks(g, 2.65, -.9); },
 teses(g){ caixa(1, 1.3, .5, mat('#1C232E'), 2.5, .65, -1.9, g); for (let i = 0; i < 3; i++) caixa(.35, .04, .03, lum(0xFF7A66), 2.5, .3 + i * .38, -1.63, g); caixa(1.3, .4, .7, estofo, 2, .28, 1.5, g); caixa(1.3, .45, .18, estofo, 2, .6, 1.8, g); },
 mini(g, t){ mesaDe(g, 1.9, -.9, t); cil(.24, .2, .45, escuro, 2.6, .22, 1.7, g); add(new T.TorusGeometry(.24, .015, 8, 24), lum(0x35D0E0), 2.6, .45, 1.7, g).rotation.x = Math.PI / 2; },
 site(g, t){ mesaDe(g, 1.7, -.9, t); caixa(1.2, .7, .6, mat('#8C2F5E'), 2.2, .35, 1.7, g); caixa(1.24, .06, .64, aco, 2.2, .72, 1.7, g); },
 reuniao(g){ cil(1.35, 1.35, .07, mat('#161C27', {roughness:.25}), 0, .8, .5, g, 40); cil(.12, .4, .8, aco, 0, .4, .5, g); const a = add(new T.TorusGeometry(1.35, .02, 8, 48), neon, 0, .84, .5, g); a.rotation.x = Math.PI / 2;
   holo = add(new T.IcosahedronGeometry(.36, 1), new T.MeshBasicMaterial({color:0x4DA3FF, wireframe:true}), 0, 1.45, .5, g); planta(g, 2.7, 1.9); }};
const rot = $('rot');
for (const s of SALAS) { s.x = -W / 2 + (s.col + .5) * LC; s.z = (s.fila === 'fundo' ? -1 : 1) * (ZC + FF / 2); s.porta = {x:s.x, z:s.fila === 'fundo' ? -ZC : ZC};
  const g = s.g = new T.Group(); g.position.set(s.x, 0, s.z); A.add(g);
  const ch = caixa(LC - .3, .02, FF - .3, mat(new T.Color('#1C2432').lerp(new T.Color(s.cor), .06)), 0, .012, 0, g); luzChao(s.cor, LC * .95, FF * .95, 0, 0, .2, g);
  const f = lum(s.cor); for (const z of [-1, 1]) caixa(LC - .3, .03, .05, f, 0, .02, z * (FF / 2 - .17), g); for (const x of [-1, 1]) caixa(.05, .03, FF - .3, f, x * (LC / 2 - .17), .02, 0, g);
  const t = telas[s.id] = telaDe(s), tm = s.tm = new T.MeshBasicMaterial({map:t}), tx = s.fila === 'fundo' ? 0 : -1.9, tw = s.fila === 'fundo' ? 2.7 : 2, tz = -FF / 2 + (s.fila === 'fundo' ? .2 : .35);
  caixa(tw + .14, tw / 1.8 + .14, .08, escuro, tx, 1.95 - (s.fila === 'fundo' ? 0 : .35), tz, g); add(new T.PlaneGeometry(tw, tw / 1.8), tm, tx, 1.95 - (s.fila === 'fundo' ? 0 : .35), tz + .05, g);
  if (s.fila !== 'fundo') for (const d of [-.7, .7]) cil(.03, .03, 1.1, aco, tx + d, .55, tz, g, 8);
  if (s.agentes.length) mesaDe(g, -1.5, -.6, t); extra[s.id](g, t);
  if (!s.ligada) { const esc_ = new Map(); globo = holo = moeda = null;   // sala desligada: mesmos móveis, no escuro
    g.traverse(o => { if (!o.material) return; if (o.material.blending === T.AdditiveBlending) { o.visible = false; return; } let m = esc_.get(o.material); if (!m) { m = o.material.isMeshBasicMaterial ? mat('#0B1019') : o.material.clone(); if (!o.material.isMeshBasicMaterial) { m.color.multiplyScalar(.13); if (m.emissive) m.emissive.setScalar(0); } esc_.set(o.material, m); } o.material = m; }); }
  g.traverse(o => o.userData.sala = s.id);
  if (s.ligada) s.agentes.forEach((n, i) => { const r = robo(s.cor), casa = {x:s.x + (i ? 1.7 : -1.5), z:s.z + (i ? -.1 : .2)}; r.g.position.set(casa.x, 0, casa.z); r.g.rotation.y = Math.PI; r.g.traverse(o => o.userData.sala = s.id); A.add(r.g);
    AG.push({...r, n, s, casa, x:casa.x, z:casa.z, rot:Math.PI, rota:[], fase:Math.random() * 9, modo:'mesa'}); });
  const p = s.el = document.createElement('button'); p.type = 'button'; p.className = 'pl'; p.style.setProperty('--c', s.cor); p.onclick = () => abrir(s.id); rot.appendChild(p); }

/* ---- prédio: o andar do time em cima, simplificado ---- */
const ALT = 15, P = new T.Group(); P.position.y = ALT; P.visible = false; S.add(P);
caixa(W, .3, D, mat('#1A202A'), 0, -.15, 0, P); caixa(W, 3, .25, mat('#121720'), 0, 1.5, -D / 2 - .12, P); caixa(.25, 3, D, mat('#10141C'), -W / 2 - .12, 1.5, 0, P); caixa(W, .06, .06, neon, 0, 2.97, -D / 2 + .03, P); caixa(.06, .06, D, neon, -W / 2 + .03, 2.97, 0, P);
caixa(17, .02, 4, mat('#1B2A4A'), -1, .012, -4, P);
const placa = tex(1024, 200, g => { g.font = '700 110px "Space Grotesk",Inter,sans-serif'; g.fillStyle = '#F4F6F8'; g.font = '700 92px "Space Grotesk",Inter,sans-serif'; g.fillText('LEGACY', 20, 135); const k = g.measureText('LEGACY ').width; g.fillStyle = '#4DA3FF'; g.fillText('RESEARCH', 20 + k, 135); });
add(new T.PlaneGeometry(7, 1.37), new T.MeshBasicMaterial({map:placa, transparent:true}), 7.5, 2, -D / 2 + .06, P);
['#338ced', '#e76624', '#00a888', null].forEach((c, i) => { const x = -7.5 + i * 4.2; mesaDe(P, x, -4.6, telas.noticias); if (!c) return; add(new T.CapsuleGeometry(.27, .5, 6, 14), mat(c), x, .95, -3.6, P); add(new T.SphereGeometry(.24, 18, 14), mat('#C08A60'), x, 1.65, -3.6, P); add(new T.SphereGeometry(.255, 18, 10, 0, 7, 0, 1.6), mat('#1A120C'), x, 1.69, -3.6, P); });
caixa(8, 2.1, .04, vidro, -8, 1.05, .6, P); caixa(.04, 2.1, 5.5, vidro, -4, 1.05, 3.4, P); caixa(8, .04, .05, neon, -8, 2.1, .6, P); caixa(.05, .04, 5.5, neon, -4, 2.1, 3.4, P); caixa(4.4, .08, 1.8, escuro, -8.3, .9, 3.4, P);
cil(2.6, 2.6, .02, mat('#243251'), 6, .015, 3.6, P, 40); caixa(3.4, .45, 1.1, estofo, 6, .35, 4.9, P); caixa(3.4, .6, .3, estofo, 6, .75, 5.35, P); cil(.7, .7, .08, escuro, 6, .5, 3, P);
const poco = caixa(1.4, ALT + 2.7, 2.1, new T.MeshBasicMaterial({color:0x2E8BFF, transparent:true, opacity:.16, depthWrite:false}), EX - .8, ALT / 2 + 1.35, 0, P); poco.position.y = -ALT / 2 + 1.35;
const cab = caixa(1.1, 2.2, 1.7, lum(0x9CCBFF), EX - .8, 0, 0, P);
P.traverse(o => o.userData.time = 1);
const plT = document.createElement('button'); plT.type = 'button'; plT.className = 'pl gr'; plT.textContent = '2º andar · Time'; plT.onclick = () => subir(); rot.appendChild(plT);
const pl1 = document.createElement('button'); pl1.type = 'button'; pl1.className = 'pl gr'; pl1.textContent = '1º andar · Agentes'; pl1.onclick = () => abrir(null); rot.appendChild(pl1);

/* ---- Ano Novo: balões com o ano, junto com o Natal ---- */
const BAL = legacyBaloes(T, calmo, c => new T.Color(c).convertSRGBToLinear().lerp(new T.Color(c), .4));
BAL.numeros(A, 2, 4.8, -D / 2, 2.3); BAL.cacho(A, W / 2 - 2.6, .3, 1.7); BAL.cacho(A, -W / 2 + .8, D / 2 - .8, 1.7);
BAL.numeros(P, 8.5, 4.6, -D / 2, 3); BAL.cacho(P, 9.5, 4.5, 1.9, 1.3); BAL.cacho(P, 1.5, 4.5, 1.9, 1.3);

/* ---- prédio fechado: fachada, térreo, telhado e rua ---- */
const F = new T.Group(); F.visible = false; S.add(F); const AN = 3.3, TOPO = AN * 3, carros = [];
{ const corpo = new T.Group(); F.add(corpo); F.corpo = corpo;
  // fachada desenhada: térreo com a recepção, 1º andar com a cor de cada sala, 2º andar com o time
  const gente = (g, x, y, cor, robo) => { g.fillStyle = 'rgba(5,9,18,.8)'; g.beginPath(); if (robo) g.ellipse(x, y - 58, 21, 18, 0, 0, 7); else g.arc(x, y - 60, 14, 0, 7); g.fill(); g.beginPath(); g.ellipse(x, y - 8, 20, 36, 0, 0, 7); g.fill(); if (robo) { g.fillRect(x - 1.5, y - 90, 3, 16); g.fillStyle = cor; g.beginPath(); g.arc(x, y - 91, 4.5, 0, 7); g.fill(); g.fillStyle = '#CFE6FF'; g.beginPath(); g.arc(x - 7, y - 58, 3, 0, 7); g.arc(x + 7, y - 58, 3, 0, 7); g.fill(); } };
  const fachada = (larg, cols, frente) => tex(Math.round(larg * 78), Math.round(TOPO * 78), (g, w, h) => { const a = h / 3; g.fillStyle = '#131A27'; g.fillRect(0, 0, w, h);
    for (let n = 0; n < 3; n++) { const y = n * a + 34, ah = a - 62, cw = w / cols.length;
      cols.forEach((c, i) => { const cor = n === 0 ? ['#4DA3FF', '#FFD9A0', '#4DA3FF', '#FFD9A0'][i % 4] : n === 1 ? c : '#FFE0B0', x = i * cw + 16, lw = cw - 32;
        const gr = g.createLinearGradient(0, y, 0, y + ah); gr.addColorStop(0, cor); gr.addColorStop(1, '#0C1424'); g.fillStyle = '#0A1020'; g.fillRect(x, y, lw, ah); g.globalAlpha = n === 2 ? .5 : .62; g.fillStyle = gr; g.fillRect(x, y, lw, ah); g.globalAlpha = 1;
        g.save(); g.beginPath(); g.rect(x, y, lw, ah); g.clip(); if (n === 1 && c !== '#1A2334') gente(g, x + lw * (.3 + (i % 2) * .35), y + ah - 34, c, true); if (n === 0 && i < 3) gente(g, x + lw * (.35 + (i % 2) * .3), y + ah - 34, c, false);
        g.fillStyle = 'rgba(255,255,255,.07)'; g.beginPath(); g.moveTo(x + lw * .1, y); g.lineTo(x + lw * .3, y); g.lineTo(x + lw * .05, y + ah); g.lineTo(x - lw * .15, y + ah); g.fill(); g.restore();
        g.fillStyle = '#131A27'; for (let k = 1; k < 3; k++) g.fillRect(x + lw * k / 3 - 3, y, 6, ah); });
      g.fillStyle = '#4DA3FF'; g.fillRect(0, n * a + 6, w, 5); }
    if (frente) { const m = w / 2; g.fillStyle = '#131A27'; g.fillRect(m - 170, a * 2 + 14, 340, a); g.fillStyle = '#BFDcFF'; g.fillRect(m - 105, a * 2 + 62, 210, a - 62); g.fillStyle = '#131A27'; g.fillRect(m - 4, a * 2 + 62, 8, a); g.fillStyle = '#F4F6F8'; g.font = '700 36px "Space Grotesk",Inter,sans-serif'; g.textAlign = 'center'; g.fillText('LEGACY', m, a * 2 + 49); } });
  const cx = f => SALAS.filter(s => s.fila === f).sort((a, b) => a.col - b.col).map(s => s.ligada ? s.cor : '#1A2334'), lado = mat('#131A27');
  const mf = new T.MeshBasicMaterial({map:fachada(W, cx('frente'), true)}), ml = new T.MeshBasicMaterial({map:fachada(D, [cx('fundo')[NC - 1], cx('frente')[NC - 1]], false)});
  const pr = new T.Mesh(new T.BoxGeometry(W, TOPO, D), [ml, lado, mat('#1C2536'), lado, mf, lado]); pr.position.y = TOPO / 2; pr.castShadow = true; corpo.add(pr);
  // telhado
  for (const [w, d, x, z] of [[W + .3, .25, 0, D / 2], [W + .3, .25, 0, -D / 2], [.25, D, W / 2, 0], [.25, D, -W / 2, 0]]) { caixa(w, .6, d, mat('#1A2233'), x, TOPO + .3, z, corpo); caixa(w, .05, d + .03, neon, x, TOPO + .62, z, corpo); }
  for (const x of [-9.5, -6.8]) { caixa(2, 1, 1.6, mat('#3A465C'), x, TOPO + .5, -3, corpo); cil(.55, .55, .1, escuro, x, TOPO + 1.05, -3, corpo); }
  caixa(3, 1.7, 2.6, mat('#222C40'), 8.5, TOPO + .85, -3.6, corpo); cil(.05, .08, 4, aco, 8.5, TOPO + 3.6, -3.6, corpo); F.ponta = add(new T.SphereGeometry(.16, 12, 10), lum(0xFF5A5F), 8.5, TOPO + 5.7, -3.6, corpo);
  caixa(13.4, 2.3, .12, mat('#0A0F1C'), 0, TOPO + 2, D / 2 - .9, corpo);
  add(new T.PlaneGeometry(13, 2.54), new T.MeshBasicMaterial({map:placa, transparent:true, side:T.DoubleSide}), .3, TOPO + 2, D / 2 - .8, corpo); for (const x of [-5.4, 0, 5.4]) cil(.05, .05, 1.6, aco, x, TOPO + .8, D / 2 - .9, corpo, 8);
  caixa(3.6, .14, 1.5, mat('#22304C'), 0, AN - .15, D / 2 + .75, corpo); caixa(3.6, .05, .05, neon, 0, AN - .15, D / 2 + 1.5, corpo); luzChao('#4DA3FF', 7, 5, 0, D / 2 + 2, .7, F);
  if (NATAL) { varal([-W / 2, TOPO + .45, D / 2 + .2], [W / 2, TOPO + .45, D / 2 + .2], 14, .1, corpo); varal([W / 2 + .2, TOPO + .45, D / 2], [W / 2 + .2, TOPO + .45, -D / 2], 6, .1, corpo); caixa(W - .4, .14, D - .4, mat('#8C9CBC', {roughness:.95}), 0, TOPO + .03, 0, corpo); caixa(3.7, .1, 1.6, nevado, 0, AN - .04, D / 2 + .75, corpo); pinheiro(3.6, D / 2 + 1.9, 2.8, corpo); pinheiro(-3.6, D / 2 + 1.9, 2.8, corpo);
    const n = 420, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - .5) * (W + 22); p[i * 3 + 1] = Math.random() * 20; p[i * 3 + 2] = (Math.random() - .5) * (D + 24); } neve = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(p, 3)), new T.PointsMaterial({color:0xffffff, size:3, sizeAttenuation:false, transparent:true, opacity:.8})); neve.raycast = () => {}; F.add(neve); }
  corpo.traverse(o => o.userData.andar = 'corpo');
  // rua, calçada, postes, árvores e dois carros
  caixa(W + 9, .2, D + 8, mat('#2A3447'), 0, -.11, 0, F); caixa(W + 22, .1, 6, mat('#10151F'), 2, -.16, D / 2 + 7, F); caixa(6, .1, D + 21, mat('#10151F'), W / 2 + 7.5, -.165, 1, F);
  for (let i = 0; i < 11; i++) caixa(1.5, .02, .12, lum(0x8C9BB5), -W / 2 - 7 + i * 3.2, -.1, D / 2 + 7, F);
  for (let i = 0; i < 6; i++) caixa(.12, .02, 1.5, lum(0x8C9BB5), W / 2 + 7.5, -.1, -D / 2 - 1 + i * 3, F);
  for (const [x, z] of [[-11, D / 2 + 2.6], [-5.5, D / 2 + 2.6], [5.5, D / 2 + 2.6], [11, D / 2 + 2.6], [W / 2 + 2.8, -4.5], [W / 2 + 2.8, 2]]) { cil(.13, .17, 1.2, mat('#5B4634'), x, .6, z, F, 8); add(new T.IcosahedronGeometry(.95, 0), mat('#23694B', {flatShading:true}), x, 1.9, z, F); add(new T.IcosahedronGeometry(.6, 0), mat('#2E7D5B', {flatShading:true}), x + .3, 2.7, z - .1, F); }
  for (const [x, z] of [[-8.2, D / 2 + 3.4], [8.2, D / 2 + 3.4], [W / 2 + 3.6, -1.2]]) { cil(.05, .07, 3.4, aco, x, 1.7, z, F, 8); add(new T.SphereGeometry(.2, 12, 10), lum(0xFFE2AE), x, 3.45, z, F); luzChao('#FFC979', 5, 5, x, z, .55, F); }
  for (const [cor, z, v] of [['#3D7BFF', D / 2 + 8.4, 3.4], ['#E9EDF5', D / 2 + 5.6, -2.7]]) { const c = new T.Group(); F.add(c); caixa(2.3, .5, 1.1, mat(cor, {roughness:.35}), 0, .4, 0, c); caixa(1.2, .42, .96, mat('#0C1424', {roughness:.2}), -.1, .84, 0, c); const s = Math.sign(v); for (const k of [-.36, .36]) { caixa(.05, .14, .22, lum(0xFFF1CE), s * 1.16, .44, k, c); caixa(.05, .12, .22, lum(0xFF4A4F), -s * 1.16, .44, k, c); for (const q of [-.7, .7]) cil(.23, .23, .12, escuro, q, .15, k * 1.45, c, 14).rotation.x = Math.PI / 2; } carros.push({c, z, v, x:v > 0 ? -4 : 6}); }
}
BAL.numeros(F.corpo, 1.5, TOPO + 2.2, -1.6, 4.2, Math.PI / 4, 2); for (const x of [-2.3, 2.3]) BAL.cacho(F, x, D / 2 + 1.7, 2, 1.2);

/* ---- movimento: mesa > porta > corredor > porta > destino ---- */
const salaDe = id => SALAS.find(s => s.id === id);
function levar(a, s, x, z, fim){ const o = a.em || a.s, r = [];
  if (o !== s) { const lado = q => q.fila === 'fundo' ? 1 : -1; r.push({x:o.porta.x, z:o.porta.z - lado(o) * .7}, {x:o.porta.x, z:-lado(o) * .4}, {x:s.porta.x, z:-lado(s) * .4}, {x:s.porta.x, z:s.porta.z - lado(s) * .7}); }
  if (a.s === s && s.id === 'mini' || a.casa.x === x) r.push({x, z:z + .5}); r.push({x, z}); a.rota = r; a.em = s; a.fim = fim; a.modo = 'anda'; }
const voltar = a => { a.folha.visible = false; a.fala = ''; levar(a, a.s, a.casa.x, a.casa.z, () => { a.modo = 'mesa'; a.vira = Math.PI; }); };
let reun = false, prox = 3;
function visita(){ const l = AG.filter(a => a.modo === 'mesa' && a.s.leva && (salaDe(a.s.leva[0]).ligada) && AG.some(b => b !== a && b.modo === 'mesa')); if (!l.length || AG.filter(a => a.modo !== 'mesa').length > 1) return;
  const a = l[Math.random() * l.length | 0], [id, txt] = a.s.leva, s = salaDe(id); a.folha.visible = true; a.fala = txt;
  const co = s === a.s && AG.find(b => b !== a && b.s === s); if (co) { levar(a, s, co.casa.x + .95, co.casa.z + .75, () => { a.modo = 'fala'; a.vira = -Math.PI / 2; a.ate = tempo + 2.6; }); return; }
  levar(a, s, s.x + .2, s.z + (id === 'reuniao' ? -1.5 : .9), () => { a.modo = 'fala'; a.vira = Math.PI / 4; a.ate = tempo + 2.6; }); }
function reuniao(){ reun = !reun; $('b-reu').setAttribute('aria-pressed', reun); $('b-reu').textContent = reun ? 'Encerrar reunião' : 'Chamar reunião'; const s = salaDe('reuniao');
  AG.forEach((a, i) => { a.folha.visible = false; a.fala = ''; if (!reun) return voltar(a); const g = i / AG.length * Math.PI * 2 + .2, x = s.x + Math.sin(g) * 1.95, z = s.z + .5 + Math.cos(g) * 1.75; levar(a, s, x, z, () => { a.modo = 'reuniao'; a.vira = g + Math.PI; }); });
  if (reun) abrir('reuniao'); else abrir(null); }

/* ---- câmera ---- */
let sel = null, predio = false, fechado = false;
const cabe = () => { const a = cena.clientWidth / cena.clientHeight; return predio && fechado ? Math.max(17, 20.5 / a) : predio ? Math.max(19.5, 17.3 / a) : Math.max(13, 17.3 / a); };
function mira(){ const s = sel && salaDe(sel); if (predio) { alvoF.set(fechado ? 1.5 : 0, fechado ? 5.2 : ALT / 2 + .3, fechado ? 1.5 : 0); alvoM = cabe(); } else if (s) { alvoF.set(s.x, .8, s.z); alvoM = Math.max(4.6, 4.6 / (cena.clientWidth / cena.clientHeight)); } else { alvoF.set(0, .3, 0); alvoM = cabe(); } cena.classList.toggle('longe', !s); }
function camera(k){ foco.lerp(alvoF, k); meia += (alvoM / zoomM - meia) * k; const w = cena.clientWidth, h = cena.clientHeight, a = w / h; cam.left = -meia * a; cam.right = meia * a; cam.top = meia; cam.bottom = -meia; cam.updateProjectionMatrix();
  cam.position.set(foco.x + Math.sin(giro) * 60, foco.y + 45, foco.z + Math.cos(giro) * 60); cam.lookAt(foco); cam.updateMatrixWorld(); }
function tam(){ ren.setSize(cena.clientWidth, cena.clientHeight, false); mira(); } new ResizeObserver(tam).observe(cena);

/* ---- quadro a quadro ---- */
let tempo = 0, ult = 0; const v = new T.Vector3(), falas = AG.map(() => { const d = document.createElement('div'); d.className = 'fala'; d.hidden = true; rot.appendChild(d); return d; });
const por = (e, x, y, z) => { v.set(x, y, z).project(cam); e.style.transform = `translate(${((v.x + 1) / 2 * cena.clientWidth).toFixed(1)}px,${((1 - v.y) / 2 * cena.clientHeight).toFixed(1)}px) translate(-50%,-100%)`; };
let parado = false;
function quadro(ms){ if (parado) { ult = ms; requestAnimationFrame(quadro); return; } const dt = Math.min(.05, (ms - ult) / 1000 || 0); ult = ms; tempo += dt; const q = calmo ? 0 : tempo;
  camera(calmo ? 1 : 1 - Math.exp(-dt * 5));
  if (!reun && !calmo && tempo > prox) { prox = tempo + 5 + Math.random() * 4; visita(); }
  AG.forEach((a, i) => { const f = q * 2 + a.fase; let and = false;
    if (a.rota.length) { const p = a.rota[0], dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz), vel = calmo ? 99 : 2.7 * dt; if (d <= vel) { a.x = p.x; a.z = p.z; a.rota.shift(); if (!a.rota.length && a.fim) { const x = a.fim; a.fim = null; x(); } } else { a.x += dx / d * vel; a.z += dz / d * vel; a.vira = Math.atan2(dx, dz); and = true; } }
    if (a.modo === 'fala' && tempo > a.ate) voltar(a);
    if (a.vira != null) { let r = a.vira - a.rot; r = Math.atan2(Math.sin(r), Math.cos(r)); a.rot += r * (calmo ? 1 : Math.min(1, dt * 9)); }
    a.g.position.set(a.x, 0, a.z); a.g.rotation.y = a.rot; const dorme = a.modo === 'mesa' && a.s.st === 'pausa'; a.c.position.y = .1 + Math.sin(f) * (dorme ? .015 : .05); a.c.rotation.x = and ? .16 : 0;
    a.cab.rotation.x = dorme ? .4 : 0; a.cab.rotation.y = a.modo === 'mesa' && !dorme ? Math.sin(f * .3) * .3 : a.modo === 'reuniao' ? Math.sin(f * .5) * .4 : 0;
    const pis = Math.sin(f * .9) > .985 || dorme ? .12 : 1; a.olhos.forEach(o => o.scale.y = pis);
    a.br.forEach((b, k) => b.rotation.x = a.folha.visible ? -1.25 : a.modo === 'mesa' && !dorme ? -1.15 + Math.sin(f * 5 + k * 2) * .1 : and ? Math.sin(f * 3 + k * 3) * .4 : a.modo === 'reuniao' && Math.sin(f * .4) > .5 ? -.8 + Math.sin(f * 3 + k) * .3 : -.1);
    const e = falas[i]; e.hidden = !a.fala || predio || (cena.clientWidth < 600 && !sel); if (!e.hidden) { if (e.textContent !== a.fala) e.textContent = a.fala; por(e, a.x, 2.15, a.z); } });
  if (globo) globo.rotation.y = q * .4; if (moeda) moeda.rotation.y = q * .9; if (holo) { holo.rotation.y = q * .5; holo.position.y = 1.45 + Math.sin(q) * .05; } piscas.forEach((p, i) => p.visible = Math.sin(q * 3 + i * 1.7) > -.5);
  const k = calmo ? .5 : (Math.sin(q * .7) + 1) / 2; cab.position.y = 1.2 - ALT * (1 - k);
  for (const s of SALAS) por(s.el, s.x + (s.fila === 'fundo' ? 0 : 0), s.fila === 'fundo' ? 3.15 : 2.35, s.fila === 'fundo' ? -D / 2 : s.z - FF / 2 + .3);
  for (const s of SALAS) s.el.hidden = predio || !s.ligada; pl1.hidden = !predio; if (predio) fechado ? por(pl1, W / 2, AN * 1.1, D / 2) : por(pl1, W / 2, -1.6, D / 2);
  plT.hidden = !predio; if (predio) fechado ? por(plT, W / 2, AN * 2.6 + .4, D / 2) : por(plT, 0, ALT + 3.4, -D / 2);
  BAL.anima(tempo);
  if (NATAL && !calmo) { const z = Math.floor(tempo / .7); for (const l of luzes) l.m.color.copy(l.c).multiplyScalar((l.k + z) % 4 < 2 ? 1 : .3); if (neve && F.visible) { const a = neve.geometry.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i) - dt * (1.1 + i % 5 * .2); a.setY(i, y < 0 ? 20 : y); } a.needsUpdate = true; } }
  if (F.visible) { F.corpo.scale.y += (1 - F.corpo.scale.y) * (calmo ? 1 : 1 - Math.exp(-dt * 5)); F.ponta.visible = calmo || Math.sin(q * 3) > -.2; for (const c of carros) { if (!calmo) c.x += c.v * dt; if (Math.abs(c.x) > 21) c.x = -Math.sign(c.v) * 17; c.c.position.set(c.x, 0, c.z); } } ren.render(S, cam); requestAnimationFrame(quadro); }

/* ---- painel ---- */
const ST = {trab:['Trabalhando', ''], pausa:['Em pausa', 'pa'], chama:['Precisa de você', 'am'], livre:['Livre', 'pa'], pronto:['Relatório pronto', ''], espera:['Próximo às 7h', 'pa']};
const stDe = s => s.st;
const placas = () => SALAS.forEach(s => { s.el.innerHTML = `<i></i><span>${esc(nome(s))}</span>`; s.el.setAttribute('aria-label', nome(s)); s.el.classList.toggle('am', s.st === 'chama'); s.el.classList.toggle('on', s.id === sel); });
function lado(){ const s = sel && salaDe(sel), b = $('side'); placas();
  if (predio) { b.innerHTML = `<h2>Escolha um andar</h2>${[['time', '#4DA3FF', '2º andar · Time', 'Só as pessoas da Legacy'], ['agentes', '#7A5CFF', '1º andar · Agentes', 'Sala de notícias ligada']].map(x => `<button class="ls" type="button" data-ir="${x[0]}" style="--c:${x[1]}"><i></i><span><b style="color:var(--tx);font-size:15px">${x[2]}</b><span>${x[3]}</span></span><em>Entrar</em></button>`).join('')}<p class="peq">No térreo fica a recepção, por enquanto só na fachada.</p>`; return; }
  if (s && !s.ligada) { b.innerHTML = '<button class="btn" data-v>← Andar todo</button><h2 style="margin-top:16px">Sala desligada</h2><p>Ainda não tem função. Quando vocês decidirem o que ela faz, a gente liga e põe um robô.</p>'; return; }
  if (!s) { const l = SALAS.filter(x => x.ligada);
    b.innerHTML = `<h2>Sala de notícias</h2><p>O Repórter junta as notícias. O Editor confere e fecha a edição. Ela chega para todo mundo em Conversas, no horário que vocês escolherem.</p><div class="lin"><button class="btn p" data-ir="time">Ir para as conversas</button><button class="btn" data-ir="noticias">Última edição</button></div>
    <div class="lin"><button class="btn" data-s="noticias">Entrar na sala</button></div><p class="peq" style="margin-top:18px">As outras ${SALAS.length - l.length} salas estão desligadas até terem função.</p>`; return; }
  b.innerHTML = `<button class="btn" data-v>← Andar todo</button><h2 style="margin-top:16px">${esc(nome(s))}</h2><p class="peq">${esc(s.agentes.join(' e ') || 'Todos os agentes')} · ${ST[stDe(s)][0].toLowerCase()}</p><p id="p-faz">${esc(faz(s))}</p>
  ${s.id === 'noticias' ? '<div class="lin"><button class="btn p" data-ir="noticias">Abrir a última edição</button></div>' : ''}
  ${s.st === 'chama' ? `<div class="pend"><p>${esc(s.pede)}</p><button class="btn" data-ok="${s.id}">Já vi</button></div>` : ''}
  <h3>De onde lê</h3><ul>${s.le.map(x => `<li>${esc(x)}</li>`).join('')}</ul><h3>O que entrega</h3><p>${esc(s.entrega)}</p><h3>Limite</h3><p>${esc(s.limite)}</p>
  <h3>Mudar esta sala</h3><label for="i-n">Nome da sala<input id="i-n" maxlength="24" value="${esc(nome(s))}"></label><label for="i-f">O que ela faz<textarea id="i-f" rows="3" maxlength="240">${esc(faz(s))}</textarea></label>
  <div class="lin"><button class="btn" data-orig>Voltar ao original</button></div><p class="peq">Salva sozinho, só neste navegador.</p>`; }
function abrir(id){ sel = id; zoomM = 1; if (predio) { trocaPredio(false); irPara('agentes'); } mira(); lado(); $('side').scrollTop = 0; }
function trocaPredio(on){ predio = on; const f = on && fechado; if (f && !F.visible) F.corpo.scale.y = .05; F.visible = f; P.visible = on && !f; A.visible = !f;
  $('b-reu').hidden = on || !salaDe('reuniao').ligada; $('tit').textContent = on ? 'Prédio da Legacy' : 'Andar dos agentes'; $('vista').hidden = !on; $('andares').hidden = on; document.querySelector('.dica').textContent = (on ? 'Clique num andar para entrar' : 'Clique numa sala para entrar') + ' · arraste para girar'; $('v-ab').setAttribute('aria-pressed', !fechado); $('v-fe').setAttribute('aria-pressed', fechado); }
const vista = f => { fechado = f; zoomM = 1; trocaPredio(true); mira(); lado(); }; $('v-ab').onclick = () => vista(false); $('v-fe').onclick = () => vista(true);
$('side').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.ir) irPara(d.ir); else if (d.s) abrir(d.s); else if ('v' in d) abrir(null); else if (d.ok) { salaDe(d.ok).st = 'trab'; lado(); } else if ('orig' in d) { delete mud[sel]; guarda(); redes(salaDe(sel)); lado(); } });
const redes = s => { s.tm.map = telaDe(s); s.tm.needsUpdate = true; };
$('side').addEventListener('input', e => { const s = salaDe(sel); if (!s) return; mud[sel] = {...mud[sel], [e.target.id === 'i-n' ? 'nome' : 'faz']:e.target.value.trim()}; guarda(); placas(); $('side').querySelector('h2').textContent = nome(s); $('p-faz').textContent = faz(s); redes(s); });
$('b-reu').onclick = reuniao; $('andares').onclick = e => { const b = e.target.closest('[data-ir]'); if (b) irPara(b.dataset.ir); };

/* ---- conversa com o aplicativo (app.html): pausa e troca de vista ---- */
const irPara = v => { if (/[?&]app=1/.test(location.search)) parent.postMessage({tipo:'legacy-ir', para:v}, '*'); else location.href = 'app.html#' + v; };
function subir(){ irPara('time'); }
addEventListener('message', e => { if (e.source !== parent || !e.data) return; if (e.data.tipo === 'legacy-pausa') parado = !!e.data.v; if (e.data.tipo === 'legacy-vista') { if (e.data.predio !== predio) { sel = null; trocaPredio(e.data.predio); mira(); if (e.data.ja) { foco.copy(alvoF); meia = alvoM; } lado(); } } });

/* ---- mouse e toque ---- */
const ray = new T.Raycaster(), m2 = new T.Vector2(), cv = ren.domElement; let ar = null;
cv.addEventListener('pointerdown', e => { ar = {x:e.clientX, g:giro, m:false}; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => { if (!ar) return; const d = e.clientX - ar.x; if (Math.abs(d) > 5) ar.m = true; if (ar.m) giro = Math.max(.12, Math.min(1.42, ar.g - d * .005)); });
cv.addEventListener('pointercancel', () => ar = null);
cv.addEventListener('pointerup', e => { const a = ar; ar = null; if (!a || a.m) return; const r = cv.getBoundingClientRect(); m2.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(m2, cam);
  const h = ray.intersectObjects(predio && fechado ? [F] : [A, ...(predio ? [P] : [])], true).find(x => !x.object.userData.vidro && !x.object.material.transparent); const u = h?.object.userData || {}; if (predio && fechado) { if (u.andar) h.point.y > AN * 2 ? subir() : abrir(null); return; } if (u.elev || u.time) subir(); else if (u.sala) abrir(u.sala); else if (sel) abrir(null); });
const zz = k => { zoomM = Math.max(.7, Math.min(3, zoomM * k)); }; $('zp').onclick = () => zz(1.25); $('zm').onclick = () => zz(.8);
cv.addEventListener('wheel', e => { e.preventDefault(); zz(e.deltaY < 0 ? 1.08 : .925); }, {passive:false});
addEventListener('keydown', e => { if (e.key === 'Escape' && sel) { abrir(null); mira(); } });
$('b-reu').hidden = !salaDe('reuniao').ligada; lado(); tam(); foco.copy(alvoF); meia = alvoM; requestAnimationFrame(quadro);
document.fonts?.ready.then(() => SALAS.forEach(redes));
})();
