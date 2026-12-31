/* Balões do Ano Novo: aparecem sozinhos de 26 de dezembro a 6 de janeiro, com o ano que está chegando. Usado na sala e no prédio. */
window.legacyBaloes = (T, calmo, cor = c => new T.Color(c)) => {
  const d = new Date(), m = d.getMonth(), dia = d.getDate(), ano = m === 11 && dia >= 26 ? d.getFullYear() + 1 : m === 0 && dia <= 6 ? d.getFullYear() : 0, soltos = [];
  if (!ano) return {numeros(){}, cacho(){}, anima(){}};
  const brilho = c => new T.MeshPhongMaterial({color:cor(c), emissive:cor(c), emissiveIntensity:.22, specular:0xffffff, shininess:90}), OURO = brilho('#F0B429'), CORES = ['#3D7BFF', '#7A5CFF', '#F0B429', '#F4F6F8', '#B65CFF'].map(brilho);
  const fio = new T.LineBasicMaterial({color:0xB9C4DA, transparent:true, opacity:.55}), linha = (a, b, pai) => { const l = new T.Line(new T.BufferGeometry().setFromPoints([a, b].map(p => new T.Vector3(...p))), fio); l.raycast = () => {}; pai.add(l); };
  // cada número é um tubo gordo, como balão metalizado; c = curva, r = traços retos, o = anel [x, y, rx, ry]
  const N = {0:{o:[[.3, .5, .27, .5]]}, 1:{r:[[.1, .78, .34, 1], [.34, 1, .34, 0]]}, 2:{c:[[.03, .76, .12, .94, .3, 1, .5, .93, .57, .73, .47, .51, .24, .24, .03, 0]], r:[[.03, 0, .58, 0]]}, 3:{c:[[.05, .9, .28, 1, .52, .9, .53, .66, .28, .54], [.28, .54, .56, .44, .57, .14, .3, 0, .04, .1]]}, 4:{r:[[.42, 1, .02, .32], [.02, .32, .6, .32], [.44, .6, .44, 0]]},
    5:{r:[[.54, 1, .1, 1], [.1, 1, .07, .56]], c:[[.07, .56, .34, .62, .56, .46, .55, .16, .3, 0, .04, .1]]}, 6:{o:[[.3, .29, .26, .29]], c:[[.46, 1, .2, .78, .05, .36]]}, 7:{r:[[.03, 1, .58, 1], [.58, 1, .22, 0]]}, 8:{o:[[.3, .75, .22, .25], [.3, .26, .27, .26]]}, 9:{o:[[.3, .71, .26, .29]], c:[[.55, .64, .4, .22, .14, 0]]}};
  const R = .105, tubo = (c, fecha, g) => { const t = new T.Mesh(new T.TubeGeometry(c, 40, R, 14, !!fecha), OURO); g.add(t); if (!fecha) for (const u of [0, 1]) { const b = new T.Mesh(new T.SphereGeometry(R, 14, 10), OURO); b.position.copy(c.getPoint(u)); g.add(b); } };
  const V = (x, y) => new T.Vector3(x - .3, y, 0), pares = a => { const p = []; for (let i = 0; i < a.length; i += 2) p.push(V(a[i], a[i + 1])); return p; };
  const algarismo = n => { const g = new T.Group(), q = N[n]; (q.r || []).forEach(a => tubo(new T.LineCurve3(...pares(a)), 0, g)); (q.c || []).forEach(a => tubo(new T.CatmullRomCurve3(pares(a)), 0, g));
    (q.o || []).forEach(([x, y, rx, ry]) => tubo(new T.CatmullRomCurve3(Array.from({length:16}, (_, i) => V(x + Math.cos(i * Math.PI / 8) * rx, y + Math.sin(i * Math.PI / 8) * ry)), true), 1, g)); return g; };
  const guarda = (o, amp) => { o.traverse(x => { if (x.isMesh) { x.castShadow = true; x.raycast = () => {}; } }); soltos.push({o, y:o.position.y, f:Math.random() * 7, amp}); };
  return {
    // o ano, com cada número do tamanho h, preso por um fio de tamanho f
    numeros(pai, x, y, z, h, giro = Math.PI / 4, f = 1){ const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = giro; pai.add(g);
      [...String(ano)].forEach((n, i) => { const b = algarismo(n), s = new T.Group(); s.position.set((i - 1.5) * h * .86, i % 2 ? .06 * h : 0, 0); b.scale.setScalar(h); s.add(b); linha([0, 0, 0], [0, -f, 0], s); g.add(s); guarda(s, .035 * h); }); },
    // um cacho de balões redondos preso no chão
    cacho(pai, x, z, alt, e = 1, n = 5, y0 = 0){ const g = new T.Group(); g.position.set(x, y0, z); pai.add(g);
      for (let i = 0; i < n; i++) { const a = i * 2.4 + x, r = i ? .42 * e : 0, s = new T.Group(), b = new T.Mesh(new T.SphereGeometry(.3 * e, 20, 16), CORES[(i + Math.abs(Math.round(x))) % 5]), no = new T.Mesh(new T.ConeGeometry(.06 * e, .09 * e, 8), b.material), y = alt + (i ? (i % 3) * .3 * e : .75 * e);
        b.scale.y = 1.17; no.position.y = -.37 * e; s.add(b, no); s.position.set(Math.cos(a) * r, y, Math.sin(a) * r); linha([0, -.4 * e, 0], [-Math.cos(a) * r, -y, -Math.sin(a) * r], s); g.add(s); guarda(s, .04 * e); } },
    anima(t){ if (calmo) return; for (const s of soltos) { s.o.position.y = s.y + Math.sin(t * 1.1 + s.f) * s.amp; s.o.rotation.z = Math.sin(t * .8 + s.f) * .035; } }
  };
};
