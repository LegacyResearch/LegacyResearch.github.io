-- Mesa da redação: o robô deixa o material do dia, o redator devolve os textos e a linha é apagada quando a edição sai.
create table if not exists public.noticias_rascunho (
  dia       date primary key,
  material  jsonb not null,
  textos    jsonb,
  criado_em timestamptz not null default now()
);
alter table public.noticias_rascunho enable row level security;   -- sem política: ninguém do site lê nem escreve
revoke all on public.noticias_rascunho from anon, authenticated;
grant select, insert, update, delete on public.noticias_rascunho to service_role;
