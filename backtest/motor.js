/* Motor do backtest. Velas de 1 minuto, 9h às 18h. Preços em pontos; dinheiro em reais (1 ponto = R$ 0,20 por contrato).
   Na dúvida, conta contra: entrada e stop no mesmo minuto viram perda; stop e alvo no mesmo minuto viram stop. */
const MOTOR = (() => {
  const PT = .2;
  const abre = r => { const v = new Int32Array(2160); let p = r[1]; for (let i = 0; i < 540; i++) { const q = i * 4, o = p + r[2][q] * 5, c = o + r[2][q + 3] * 5; v[q] = o; v[q + 1] = Math.max(o, c) + r[2][q + 1] * 5; v[q + 2] = Math.min(o, c) - r[2][q + 2] * 5; v[q + 3] = c; p = c; } return v; };
  const dom = (y, m, n) => { const w = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); return `${y}-${String(m).padStart(2, '0')}-${String(1 + (7 - w) % 7 + (n - 1) * 7).padStart(2, '0')}`; };
  const ny = d => { const y = +d.slice(0, 4); return d >= dom(y, 3, 2) && d < dom(y, 11, 1) ? 630 : 690; };
  /* Horário do dia. c.modo: cal (indicador, senão c.sem), ny, fixo. Devolve {h, i: índice do indicador ou -1} ou null */
  const hora = (c, d, ag) => { if (c.modo === 'fixo') return {h:c.hfixo, i:-1}; if (c.modo === 'cal') { const g = (ag[d] || []).find(x => c.ind.includes(x[1]) && x[0] - 540 >= c.vela); if (g) return {h:g[0], i:g[1]}; if (c.sem === 'fora') return null; } return {h:ny(d), i:-1}; };
  function dia(v, c, h){ const t0 = h - 540, F = c.saida - 540, off = c.off; if (t0 - c.vela < 0 || t0 >= F) return {m:'hora', E:[]}; let hi = -1e9, lo = 1e9; for (let i = t0 - c.vela; i < t0; i++) { if (v[i * 4 + 1] > hi) hi = v[i * 4 + 1]; if (v[i * 4 + 2] < lo) lo = v[i * 4 + 2]; }
    const R = hi - lo, up = hi + off, dn = lo - off, r = {hi, lo, E:[]}; if (R <= 0 || R < c.fmin || c.fmax && R > c.fmax) { r.m = 'faixa'; return r; }
    const lim = c.prazo ? Math.min(F, t0 + c.prazo) : F, i0 = t0 + c.espera; let i = i0, s = 0, e = 0, ct = c.ct;
    for (; i < lim; i++) { const o = v[i * 4]; let a, b; if (c.conf) { if (i === i0) { if (!c.espera) continue; } const q = v[i * 4 - 1]; a = q >= up; b = q <= dn; if (!a && !b) continue; s = a ? 1 : -1; e = o; } else { a = v[i * 4 + 1] >= up; b = v[i * 4 + 2] <= dn; if (!a && !b) continue; s = a && b ? (up - o <= o - dn ? 1 : -1) : a ? 1 : -1; e = s > 0 ? Math.max(o, up) : Math.min(o, dn); } break; }
    if (!s) { r.m = 'nada'; return r; } if (c.lado && s !== c.lado) { r.m = 'lado'; return r; }
    const alvo = (s, e) => c.alvo === 'faixa' ? (s > 0 ? hi + c.av * R : lo - c.av * R) : c.alvo === 'pts' ? e + s * c.av : null, stop = (s, e) => c.stop === 'ponta' ? (s > 0 ? dn : up) : c.stop === 'faixa' ? e - s * c.sv * R : c.stop === 'pts' ? e - s * c.sv : null;
    const ae = alvo(s, e); if ((c.espera || c.conf) && ae != null && s * (e - ae) >= 0) { r.m = 'passou'; return r; } /* o preço já tinha andado até o alvo */
    for (;;) { const st0 = stop(s, e), al = alvo(s, e), k0 = i; let st = st0, x = null, z = 0, b = 0, be = 0, fav = 0; for (; i < F; i++) { const o = v[i * 4], a = v[i * 4 + 1], l = v[i * 4 + 2], novo = i === k0; if (st != null && (s > 0 ? l <= st : a >= st)) { x = novo ? st : s > 0 ? Math.min(o, st) : Math.max(o, st); z = be ? 3 : 2; b = novo ? 1 : 0; break; } if (al != null && (s > 0 ? a >= al : l <= al)) { x = s > 0 ? Math.max(al, e) : Math.min(al, e); z = 1; break; } fav = Math.max(fav, s > 0 ? a - e : e - l); if (c.be && !be && fav >= c.be * R) { be = 1; st = e; } }
      if (x == null) { x = v[F * 4]; i = F; } const pts = s * (x - e) - c.custo - c.desl * (z === 1 ? 1 : 2); r.E.push({i:k0, e, s, ct, st:st0, al, k:i, x, z, b, pts, g:pts * PT * ct});
      if (z !== 2 || ct * 2 > c.vira * c.ct || i >= F) break; s = -s; e = x; ct *= 2; if (b) i++; if (i >= F) break; }
    if (c.duv === 'tira' && r.E[0].b) { r.E = []; r.m = 'duvida'; } return r; }
  function roda(D, ag, c){ const o = []; for (const x of D) { if (x.d < c.de || x.d > c.ate || !c.sem5.includes(x.w)) continue; const q = hora(c, x.d, ag); if (!q) { o.push({x, d:x.d, m:'sem', E:[], g:0, h:0, i:-1}); continue; } const r = dia(x.v, c, q.h); r.x = x; r.d = x.d; r.h = q.h; r.i = q.i; r.g = 0; for (const t of r.E) r.g += t.g; o.push(r); } return o; }
  function conta(R, cap){ const E = []; let s = 0, p = 0, q = 0, qp = 0, zer = null, seq = 0, sm = 0, gb = 0, pb = 0, ng = 0, min = 0, pd = null, md = null, nd = 0, dg = 0; const cu = []; for (const r of R) { s += r.g; cu.push(s); if (s > p) p = s; if (p - s > q) { q = p - s; qp = q / (cap + p); } if (!zer && cap + s <= 0) zer = r.d; if (r.E.length) { nd++; if (r.g > 0) dg++; if (!pd || r.g < pd.g) pd = r; if (!md || r.g > md.g) md = r; } for (const t of r.E) { E.push([r, t]); min += t.k - t.i; if (t.g > 0) { gb += t.g; ng++; seq = 0; } else { pb -= t.g; if (++seq > sm) sm = seq; } } }
    const n = E.length, np = n - ng, mg = ng ? gb / ng : 0, mp = np ? pb / np : 0; return {tot:s, cu, E, n, ng, ac:n ? ng / n : 0, emp:mg + mp ? mp / (mp + mg) : 0, mg, mp, gb, pb, fl:pb ? gb / pb : gb ? Infinity : 0, q, qp, zer, seq:sm, min:n ? min / n : 0, pd, md, nd, dg, med:n ? s / n : 0}; }
  return {abre, ny, hora, dia, roda, conta, PT};
})();
if (typeof module !== 'undefined') module.exports = MOTOR;
