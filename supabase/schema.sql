-- =====================================================================
-- Legacy Research · banco da Análise diária e do team
-- Cole tudo no SQL Editor do Supabase e clique em "Run".
-- Pode rodar de novo sem problema: o script não apaga dados.
--
-- Quem é da equipe: qualquer usuário com login. O cadastro público fica
-- desligado no Supabase, então só existe login para quem foi convidado.
-- =====================================================================

-- ---------- Teses ----------
create table if not exists public.teses (
  id           bigint generated always as identity primary key,
  dia          date not null,                         -- pregão a que a tese se refere
  ativo        text not null,
  condicao     text not null check (condicao in ('alta','queda','acima','abaixo','entre','livre')),
  nivel        numeric,
  nivel2       numeric,
  texto        text not null check (char_length(texto) between 3 and 200),
  confianca    int  not null check (confianca between 1 and 99),
  porque       text not null default '' check (char_length(porque) <= 400),
  resultado    text check (resultado in ('acertou','errou')),
  explicacao   text not null default '' check (char_length(explicacao) <= 400),
  fechamento   numeric,
  variacao     numeric,
  criado_por   uuid default auth.uid() references auth.users on delete set null,
  criado_em    timestamptz not null default now(),
  conferido_em timestamptz,
  constraint nivel_quando_precisa check (
    (condicao in ('acima','abaixo') and nivel is not null) or
    (condicao = 'entre' and nivel is not null and nivel2 is not null and nivel2 > nivel) or
    (condicao in ('alta','queda','livre'))
  ),
  constraint livre_com_livre check ((ativo = 'livre') = (condicao = 'livre'))
);
create index if not exists teses_dia on public.teses (dia);
-- Ativos aceitos. 'win' (mini índice) e 'livre' são conferidos pela equipe; os outros, pelo robô.
alter table public.teses drop constraint if exists teses_ativo_check;
alter table public.teses add constraint teses_ativo_check check (ativo in ('ibov','win','usd','spx','ndx','brent','btc','livre'));

-- ---------- Análises (uma por pregão, em páginas) ----------
-- paginas: lista de páginas, cada uma:
--   {"tipo":"texto","aba":"O pregão","titulo":"...","texto":["parágrafo", ...],"agenda":[["10h30","CPI (EUA)"]],"proximo":false}
--   {"tipo":"imagem","aba":"Slide","titulo":"...","src":"https://.../imagem.png","legenda":"..."}
create table if not exists public.analises (
  dia            date primary key,
  paginas        jsonb not null default '[]'::jsonb check (jsonb_typeof(paginas) = 'array'),
  publicada      boolean not null default false,
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid default auth.uid() references auth.users on delete set null
);

-- ---------- Horário de Brasília ----------
create or replace function public.agora_brt() returns timestamp
language sql stable as $$ select now() at time zone 'America/Sao_Paulo' $$;

-- Uma tese de um pregão trava às 10h (Brasília) do próprio dia.
create or replace function public.tese_travada(d date) returns boolean
language sql stable as $$
  select d < public.agora_brt()::date
      or (d = public.agora_brt()::date and public.agora_brt()::time >= time '10:00')
$$;

-- ---------- Trava das 10h ----------
-- Antes das 10h: a equipe cria, edita e apaga à vontade.
-- Depois das 10h: nada muda, a não ser marcar acertou/errou nas teses que a
-- equipe confere (livre e mini índice); as outras são conferidas pelo robô.
create or replace function public.teses_trava() returns trigger
language plpgsql as $$
begin
  -- O robô conferente (chave secreta) e o SQL Editor passam direto.
  if current_user in ('service_role', 'postgres', 'supabase_admin') then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    if public.tese_travada(new.dia) then
      raise exception 'As teses do pregão de % já travaram (10h).', to_char(new.dia, 'DD/MM');
    end if;
    new.resultado := null; new.explicacao := ''; new.fechamento := null;
    new.variacao := null; new.conferido_em := null; new.criado_por := auth.uid();
    return new;
  end if;

  if tg_op = 'DELETE' then
    if public.tese_travada(old.dia) then
      raise exception 'Tese travada: depois das 10h ela não pode ser apagada.';
    end if;
    return old;
  end if;

  -- UPDATE
  if not public.tese_travada(old.dia) and not public.tese_travada(new.dia) then
    new.resultado := null; new.explicacao := ''; new.criado_por := old.criado_por;
    return new;
  end if;
  if old.ativo in ('livre', 'win')
     and new.dia = old.dia and new.ativo = old.ativo and new.condicao = old.condicao
     and new.texto = old.texto and new.confianca = old.confianca and new.porque = old.porque
     and new.nivel is not distinct from old.nivel and new.nivel2 is not distinct from old.nivel2 then
    new.conferido_em := now(); new.criado_por := old.criado_por;
    return new;
  end if;
  raise exception 'Tese travada: depois das 10h só dá para marcar o resultado de tese livre ou do mini índice.';
end $$;

drop trigger if exists teses_trava on public.teses;
create trigger teses_trava before insert or update or delete on public.teses
for each row execute function public.teses_trava();

create or replace function public.analises_carimbo() returns trigger
language plpgsql as $$
begin
  new.atualizado_em := now();
  if auth.uid() is not null then new.atualizado_por := auth.uid(); end if;
  return new;
end $$;
drop trigger if exists analises_carimbo on public.analises;
create trigger analises_carimbo before insert or update on public.analises
for each row execute function public.analises_carimbo();

-- ---------- Regras de acesso (RLS) ----------
alter table public.teses    enable row level security;
alter table public.analises enable row level security;

drop policy if exists "teses: todos leem"        on public.teses;
drop policy if exists "teses: equipe cria"       on public.teses;
drop policy if exists "teses: equipe edita"      on public.teses;
drop policy if exists "teses: equipe apaga"      on public.teses;
create policy "teses: todos leem"   on public.teses for select to anon, authenticated using (true);
create policy "teses: equipe cria"  on public.teses for insert to authenticated with check (true);
create policy "teses: equipe edita" on public.teses for update to authenticated using (true) with check (true);
create policy "teses: equipe apaga" on public.teses for delete to authenticated using (true);

drop policy if exists "analises: público lê publicadas" on public.analises;
drop policy if exists "analises: equipe lê tudo"        on public.analises;
drop policy if exists "analises: equipe escreve"        on public.analises;
create policy "analises: público lê publicadas" on public.analises for select to anon using (publicada);
create policy "analises: equipe lê tudo"        on public.analises for select to authenticated using (true);
create policy "analises: equipe escreve"        on public.analises for all to authenticated using (true) with check (true);

-- Acesso pela API (o projeto foi criado sem liberar tabelas novas automaticamente)
grant usage on schema public to anon, authenticated, service_role;
grant select on public.teses, public.analises to anon;
grant select, insert, update, delete on public.teses, public.analises to authenticated;
grant all on public.teses, public.analises to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on function public.agora_brt(), public.tese_travada(date) to anon, authenticated, service_role;

-- ---------- Imagens das análises ----------
-- Pasta pública "analises": todo mundo vê as imagens, só a equipe sobe e apaga.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('analises', 'analises', true, 5242880, array['image/png','image/jpeg','image/webp','image/gif'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/png','image/jpeg','image/webp','image/gif'];

drop policy if exists "imagens: equipe sobe"   on storage.objects;
drop policy if exists "imagens: equipe troca"  on storage.objects;
drop policy if exists "imagens: equipe apaga"  on storage.objects;
create policy "imagens: equipe sobe"  on storage.objects for insert to authenticated with check (bucket_id = 'analises');
create policy "imagens: equipe troca" on storage.objects for update to authenticated using (bucket_id = 'analises');
create policy "imagens: equipe apaga" on storage.objects for delete to authenticated using (bucket_id = 'analises');

-- ---------- Perfis da equipe ----------
-- Um perfil por login: nome, função na equipe e foto. Criado sozinho
-- quando alguém é convidado; cada um edita só o próprio.
create table if not exists public.perfis (
  id             uuid primary key references auth.users on delete cascade,
  email          text,
  nome           text not null default '' check (char_length(nome) <= 60),
  funcao         text not null default '' check (char_length(funcao) <= 60),
  foto_url       text not null default '' check (char_length(foto_url) <= 500),
  ultimo_acesso  timestamptz,
  criado_em      timestamptz not null default now()
);

create or replace function public.perfil_novo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.perfis (id, email) values (new.id, new.email)
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;
drop trigger if exists perfil_novo on auth.users;
create trigger perfil_novo after insert or update of email on auth.users
for each row execute function public.perfil_novo();
insert into public.perfis (id, email) select id, email from auth.users on conflict (id) do nothing;

-- O e-mail do perfil vem do login e não pode ser trocado pela página.
create or replace function public.perfis_guarda() returns trigger
language plpgsql as $$
begin
  if current_user not in ('service_role', 'postgres', 'supabase_admin') then
    new.email := old.email; new.id := old.id; new.criado_em := old.criado_em;
  end if;
  return new;
end $$;
drop trigger if exists perfis_guarda on public.perfis;
create trigger perfis_guarda before update on public.perfis
for each row execute function public.perfis_guarda();

alter table public.perfis enable row level security;
drop policy if exists "perfis: equipe vê" on public.perfis;
drop policy if exists "perfis: cada um edita o seu" on public.perfis;
create policy "perfis: equipe vê" on public.perfis for select to authenticated using (true);
create policy "perfis: cada um edita o seu" on public.perfis for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
grant select, update on public.perfis to authenticated;
grant all on public.perfis to service_role;

-- Fotos de perfil: cada um sobe e troca só na própria pasta (perfis/<seu id>/...).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('perfis', 'perfis', true, 2097152, array['image/png','image/jpeg','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152,
  allowed_mime_types = array['image/png','image/jpeg','image/webp'];
drop policy if exists "fotos: cada um sobe a sua"  on storage.objects;
drop policy if exists "fotos: cada um troca a sua" on storage.objects;
drop policy if exists "fotos: cada um apaga a sua" on storage.objects;
create policy "fotos: cada um sobe a sua"  on storage.objects for insert to authenticated
  with check (bucket_id = 'perfis' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "fotos: cada um troca a sua" on storage.objects for update to authenticated
  using (bucket_id = 'perfis' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "fotos: cada um apaga a sua" on storage.objects for delete to authenticated
  using (bucket_id = 'perfis' and (storage.foldername(name))[1] = auth.uid()::text);
