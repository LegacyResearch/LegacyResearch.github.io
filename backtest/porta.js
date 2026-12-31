/* Só abre com o login do team. A sessão é a mesma do team.html e da sala.html. A chave abaixo é a pública do site. */
(async () => {
  const SB_URL = 'https://dggwdkssypuamjyshkmg.supabase.co';
  const SB_KEY = 'sb_publishable_hoCFkymJ7dZGhBarLBmDpw_CgXGxl8i';
  let sessao = null; try { sessao = (await window.supabase.createClient(SB_URL, SB_KEY, {auth:{persistSession:true, autoRefreshToken:true}}).auth.getSession()).data.session; } catch (x) {}
  if (!sessao) { document.getElementById('abas').hidden = true; document.querySelector('main').innerHTML = '<div class="porta"><h1>Área do team</h1><p class="n">Entre com a sua conta para abrir o backtest.</p><a class="btn" href="../team.html">Entrar no team</a></div>'; return; }
  const s = document.createElement('script'); s.src = 'app.js?v=1'; document.body.appendChild(s);
})();
