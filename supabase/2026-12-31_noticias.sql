-- Robô das Notícias: arquivo das edições e horário de envio.
-- Rodar uma vez no Supabase: SQL Editor > New query > colar tudo > Run. Só cria coisas novas.

create table if not exists public.noticias (
  dia       date primary key,
  dados     jsonb not null,
  criado_em timestamptz not null default now()
);
alter table public.noticias enable row level security;
drop policy if exists "noticias: equipe lê" on public.noticias;
create policy "noticias: equipe lê" on public.noticias for select to authenticated using (true);   -- só o robô escreve, pela chave secreta
revoke all on public.noticias from anon, authenticated;
grant select on public.noticias to authenticated;
grant select, insert, update, delete on public.noticias to service_role;

create table if not exists public.robo_config (
  id        int primary key default 1 check (id = 1),
  hora      time not null default '20:00',
  mudado_por uuid references public.perfis on delete set null,
  mudado_em timestamptz not null default now()
);
insert into public.robo_config (id) values (1) on conflict do nothing;
alter table public.robo_config enable row level security;
drop policy if exists "robo_config: equipe lê" on public.robo_config;
drop policy if exists "robo_config: equipe muda o horário" on public.robo_config;
create policy "robo_config: equipe lê" on public.robo_config for select to authenticated using (true);
create policy "robo_config: equipe muda o horário" on public.robo_config for update to authenticated using (true) with check (id = 1 and mudado_por = auth.uid());
revoke all on public.robo_config from anon, authenticated;
grant select on public.robo_config to authenticated;
grant update (hora, mudado_por, mudado_em) on public.robo_config to authenticated;
grant select on public.robo_config to service_role;

-- aviso na hora para quem está com a sala aberta
do $$ begin
  begin alter publication supabase_realtime add table public.noticias;    exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.robo_config; exception when duplicate_object then null; end;
end $$;
