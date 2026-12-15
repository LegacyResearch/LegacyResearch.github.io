/* Ícones da Legacy: traço fino arredondado + a "pinta" do guepardo em azul claro.
   Uso: ic('tese') em JS, ou <i data-ico="tese"></i> no HTML. */
(function(){
  const ICO = {
    tese:   ['M4 5.5c2.5-1 5-1 8 .8 3-1.8 5.5-1.8 8-.8V19c-2.5-1-5-1-8 .8-3-1.8-5.5-1.8-8-.8zM12 6.3v13.5', 17, 10],
    op:     ['M7 4v3M7 16v4M5 7h4v9H5zM17 4v5M17 15v5M15 9h4v6h-4z', 12, 19],
    posts:  ['M4 10v4h3l7 4V6l-7 4zM17 9.5a3.5 3.5 0 010 5M7 14l1.2 4.5', 20, 6.5],
    sala:   ['M9 11a3 3 0 100-6 3 3 0 000 6zM3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5M15.5 5.3a3 3 0 010 5.4M17 14c1.9.5 3.2 2.3 3.6 4.8', 20.5, 8],
    placar: ['M12 20a8 8 0 100-16 8 8 0 000 16zM12 16a4 4 0 100-8 4 4 0 000 8z', 12, 12],
    ibov:   ['M3 7l5 5 4-3 4 5 5-3M3 20h18', 21, 11],
    mural:  ['M9 4h6l-1 5 3 3H7l3-3zM12 12v8', 17.5, 5],
    cam:    ['M3 7.5h3l1.5-2h9l1.5 2h3v11H3zM12 16a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4z', 18.2, 10.2],
    cal:    ['M4 6h16v14H4zM4 10h16M8 4v4M16 4v4', 15.5, 15],
    cafe:   ['M5 9h11v5a5 5 0 01-5 5h-1a5 5 0 01-5-5zM16 10h1.5a2.5 2.5 0 010 5H16M8.5 4.5c0 1 1 1 1 2M12.5 4.5c0 1 1 1 1 2', 10.5, 13.5],
    pasta:  ['M3 6.5h6l2 2h10V19H3z', 17, 14],
    sino:   ['M6 16v-5a6 6 0 0112 0v5l1.5 2h-15zM10 20.5a2 2 0 004 0', 15, 9],
    mudo:   ['M6 16v-5a6 6 0 019.5-4.9M18 11v5l1.5 2H8M10 20.5a2 2 0 004 0M4 4l16 16', null],
    mic:    ['M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM6 11a6 6 0 0012 0M12 17v4', 19, 5],
    micoff: ['M9 9v3a3 3 0 005 2.2M15 9V6a3 3 0 00-5.6-1.5M6 11a6 6 0 009.8 4.6M12 17v4M4 4l16 16', null],
    tela:   ['M3 5h18v11H3zM9 20h6M12 16v4', 17, 9],
    clip:   ['M15.5 7.5l-6.8 6.8a2 2 0 002.8 2.8l7-7a4 4 0 00-5.7-5.7l-7 7a6 6 0 008.5 8.5l5.5-5.5', null],
    cadeado:['M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3', 12, 15.5],
    chat:   ['M4 5h16v11H9l-4 3.5V16H4z', 15.5, 10.5],
    cutucar:['M8 13V6.5a1.5 1.5 0 013 0V12M11 11V5a1.5 1.5 0 013 0v6M14 11V6.5a1.5 1.5 0 013 0V14a6 6 0 01-6 6h-.5a6 6 0 01-4.7-2.3L4 14.5a1.5 1.5 0 012.3-1.9L8 14.5', 20, 4],
    relogio:['M12 20a8 8 0 100-16 8 8 0 000 16zM12 8v4l3 2', 17.5, 6.5],
    casa:   ['M4 11l8-6.5 8 6.5V20H4zM10 20v-5h4v5', 16.5, 10.5],
    doc:    ['M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 16.5h4', 9.5, 9],
    check:  ['M5 12.5l4.5 4.5L19 7.5', null],
    alerta: ['M12 4l9 16H3zM12 10v4M12 17v.5', null],
    prato:  ['M12 18a6 6 0 100-12 6 6 0 000 12zM3 5v5a2 2 0 002 2M5 5v14M21 5c-1.5 1-2 3-2 6h2v8', 12, 12],
    aula:   ['M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5M22 9v5', 18, 6.6],
    volta:  ['M9 14l-4-4 4-4M5 10h9a5 5 0 010 10h-2', 18, 6],
    pincel: ['M4 20l4-1 11-11-3-3L5 16zM14 7l3 3', 19.5, 19.5],
    bandeira:['M5 21V4M5 4h12l-2 4 2 4H5', 11, 8],
    som:    ['M4 9h4l5-4v14l-5-4H4zM16.5 9a4 4 0 010 6', 20, 7],
    time:   ['M9 11a3 3 0 100-6 3 3 0 000 6zM3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5M15.5 5.3a3 3 0 010 5.4M17 14c1.9.5 3.2 2.3 3.6 4.8', 20.5, 8],
    joia:   ['M7 11v9H4v-9zM7 11l4-7c1.5 0 2.5 1 2 3l-1 3h6a2 2 0 012 2.3l-1.2 6A2 2 0 0116.8 20H7', 19, 5],
    reuniao:['M4 6h16v14H4zM4 10h16M8 4v4M16 4v4M8 14h3M8 17h6', 16, 14.5],
    ajuste: ['M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4', null],
    pastas: ['M3 7.5h6l2 2h10V19H3zM5 7.5V5h5l2 2', 17, 14]
  };
  window.ic = function(n, cls){ const d = ICO[n]; if (!d) return '';
    return `<svg class="ico${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d[0]}"/>${d[1] != null ? `<circle class="sp" cx="${d[1]}" cy="${d[2]}" r="1.7"/>` : ''}</svg>`; };
  window.hidrataIcones = function(raiz){ (raiz || document).querySelectorAll('[data-ico]').forEach(el => { if (!el.dataset.feito) { el.insertAdjacentHTML('afterbegin', ic(el.dataset.ico)); el.dataset.feito = 1; } }); };
  const css = document.createElement('style');
  css.textContent = '.ico{width:1.15em;height:1.15em;vertical-align:-.2em;stroke:currentColor;stroke-width:1.8;fill:none;stroke-linecap:round;stroke-linejoin:round;flex:none}.ico .sp{fill:#7FA6FF;stroke:none}';
  document.head.appendChild(css);
  if (document.readyState !== 'loading') hidrataIcones(); else document.addEventListener('DOMContentLoaded', () => hidrataIcones());
})();
