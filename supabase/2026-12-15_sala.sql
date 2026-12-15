-- Sala da Legacy e Início com widgets: o que precisa existir no banco.
-- Rodar uma vez no Supabase: SQL Editor > New query > colar tudo > Run.
-- Só cria coisas novas e acrescenta colunas no perfil; não apaga nem muda nada do que já existe.
-- Todo mundo do time é "authenticated" (só entra quem foi convidado), como nas teses.

-- ---------- 1. Perfil: boneco, arrumação do Início, filtro dos indicadores, "volto já" ----------
alter table public.perfis add column if not exists boneco       jsonb;          -- pele, cabelo, camisa…; vazio = ainda não montou (abre a personalização)
alter table public.perfis add column if not exists inicio       jsonb;          -- ordem, tamanho e quais widgets aparecem
alter table public.perfis add column if not exists ind_filtro   jsonb;          -- países e importância dos indicadores
alter table public.perfis add column if not exists volta_em     timestamptz;    -- "volto às 15h20"
alter table public.perfis add column if not exists volta_motivo text check (char_length(volta_motivo) <= 30);

-- Ninguém pode montar um boneco igual ao de outra pessoa.
create or replace function public.boneco_unico() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.boneco is not null and exists (select 1 from public.perfis p where p.id <> new.id and p.boneco = new.boneco) then
    raise exception 'Esse boneco está igual ao de outra pessoa do time. Muda alguma coisa.';
  end if;
  return new;
end $$;
drop trigger if exists boneco_unico on public.perfis;
create trigger boneco_unico before update of boneco on public.perfis for each row execute function public.boneco_unico();

-- ---------- 2. Mural do time (post-its do quadro) ----------
create table if not exists public.avisos (
  id         bigint generated always as identity primary key,
  titulo     text not null default 'Aviso' check (char_length(titulo) <= 30),
  texto      text not null check (char_length(texto) between 1 and 200),
  cor        text not null default 'ama' check (cor in ('ama','azu','ver','ros','urg')),
  criado_por uuid not null default auth.uid() references public.perfis on delete cascade,
  criado_em  timestamptz not null default now(),
  feito      boolean not null default false,
  feito_por  uuid references public.perfis on delete set null,
  feito_em   timestamptz
);
alter table public.avisos enable row level security;
drop policy if exists "avisos: equipe vê"      on public.avisos;
drop policy if exists "avisos: equipe cola"    on public.avisos;
drop policy if exists "avisos: equipe marca"   on public.avisos;
drop policy if exists "avisos: quem colou tira" on public.avisos;
create policy "avisos: equipe vê"       on public.avisos for select to authenticated using (true);
create policy "avisos: equipe cola"     on public.avisos for insert to authenticated with check (criado_por = auth.uid());
create policy "avisos: equipe marca"    on public.avisos for update to authenticated using (true) with check (true);   -- qualquer um marca "feito"
create policy "avisos: quem colou tira" on public.avisos for delete to authenticated using (criado_por = auth.uid());
grant select, insert, update, delete on public.avisos to authenticated;

-- ---------- 3. Post-its privados (colados no próprio monitor) ----------
-- O texto só o dono lê. Os outros só sabem quantos tem e a cor (para o papelzinho no monitor).
create table if not exists public.lembretes (
  id        bigint generated always as identity primary key,
  dono      uuid not null default auth.uid() references public.perfis on delete cascade,
  texto     text not null check (char_length(texto) between 1 and 120),
  cor       text not null default 'ama' check (cor in ('ama','azu','ver','ros')),
  criado_em timestamptz not null default now()
);
alter table public.lembretes enable row level security;
drop policy if exists "lembretes: só o dono" on public.lembretes;
create policy "lembretes: só o dono" on public.lembretes for all to authenticated using (dono = auth.uid()) with check (dono = auth.uid());
grant select, insert, update, delete on public.lembretes to authenticated;
create or replace function public.lembretes_no_monitor() returns table (dono uuid, cor text)
language sql stable security definer set search_path = public as $$ select dono, cor from public.lembretes order by criado_em $$;
revoke all on function public.lembretes_no_monitor() from public, anon;
grant execute on function public.lembretes_no_monitor() to authenticated;

-- ---------- 4. Conversas: grupo e privadas ----------
create table if not exists public.mensagens (
  id         bigint generated always as identity primary key,
  de         uuid not null default auth.uid() references public.perfis on delete cascade,
  para       uuid references public.perfis on delete cascade,   -- vazio = grupo da Legacy
  texto      text not null default '' check (char_length(texto) <= 2000),
  tipo       text not null default 'texto' check (tipo in ('texto','arquivo','cutucar','reuniao')),
  arquivo_id bigint,
  criado_em  timestamptz not null default now()
);
create index if not exists mensagens_conversa on public.mensagens (para, de, criado_em);
alter table public.mensagens enable row level security;
drop policy if exists "mensagens: grupo ou a conversa é sua" on public.mensagens;
drop policy if exists "mensagens: cada um manda as suas"     on public.mensagens;
create policy "mensagens: grupo ou a conversa é sua" on public.mensagens for select to authenticated using (para is null or de = auth.uid() or para = auth.uid());
create policy "mensagens: cada um manda as suas"     on public.mensagens for insert to authenticated with check (de = auth.uid());
grant select, insert on public.mensagens to authenticated;

-- ---------- 5. Arquivos do time ----------
create table if not exists public.arquivos (
  id          bigint generated always as identity primary key,
  nome        text not null check (char_length(nome) <= 200),
  pasta       text not null default 'Geral' check (pasta in ('Teses','Análises','Placar','Design','Reuniões','Geral')),
  caminho     text not null unique,                               -- onde está no Storage (bucket "arquivos")
  tamanho     bigint not null default 0,
  de          uuid not null default auth.uid() references public.perfis on delete cascade,
  privado_com uuid references public.perfis on delete cascade,    -- vazio = time todo; preenchido = só os dois veem
  criado_em   timestamptz not null default now()
);
alter table public.arquivos enable row level security;
drop policy if exists "arquivos: time todo ou é seu" on public.arquivos;
drop policy if exists "arquivos: cada um sobe os seus" on public.arquivos;
drop policy if exists "arquivos: quem subiu apaga"   on public.arquivos;
create policy "arquivos: time todo ou é seu"   on public.arquivos for select to authenticated using (privado_com is null or de = auth.uid() or privado_com = auth.uid());
create policy "arquivos: cada um sobe os seus" on public.arquivos for insert to authenticated with check (de = auth.uid());
create policy "arquivos: quem subiu apaga"     on public.arquivos for delete to authenticated using (de = auth.uid());
grant select, insert, delete on public.arquivos to authenticated;

-- Bucket fechado (não é público): cada arquivo só abre para quem pode vê-lo na tabela acima.
insert into storage.buckets (id, name, public, file_size_limit)
values ('arquivos', 'arquivos', false, 26214400)   -- até 25 MB por arquivo
on conflict (id) do update set public = false, file_size_limit = 26214400;
drop policy if exists "arquivos: sobe na sua pasta" on storage.objects;
drop policy if exists "arquivos: baixa se pode ver" on storage.objects;
drop policy if exists "arquivos: apaga os seus"     on storage.objects;
create policy "arquivos: sobe na sua pasta" on storage.objects for insert to authenticated
  with check (bucket_id = 'arquivos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "arquivos: baixa se pode ver" on storage.objects for select to authenticated
  using (bucket_id = 'arquivos' and exists (select 1 from public.arquivos a where a.caminho = name
         and (a.privado_com is null or a.de = auth.uid() or a.privado_com = auth.uid())));
create policy "arquivos: apaga os seus" on storage.objects for delete to authenticated
  using (bucket_id = 'arquivos' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- 6. Calendário de posts ----------
create table if not exists public.posts (
  id        bigint generated always as identity primary key,
  titulo    text not null check (char_length(titulo) between 1 and 100),
  dia       date not null,
  hora      time,
  tipo      text not null default 'Outro' check (tipo in ('Leitura da semana','Tese do Mês','Análise do pregão','Placar','Outro')),
  situacao  text not null default 'producao' check (situacao in ('producao','agendado','publicado')),
  quem      uuid references public.perfis on delete set null,
  rede      text not null default 'Instagram e LinkedIn' check (rede in ('Instagram','LinkedIn','Instagram e LinkedIn','Site')),
  criado_por uuid not null default auth.uid() references public.perfis on delete cascade,
  criado_em timestamptz not null default now()
);
alter table public.posts enable row level security;
drop policy if exists "posts: equipe organiza" on public.posts;
create policy "posts: equipe organiza" on public.posts for all to authenticated using (true) with check (true);
grant select, insert, update, delete on public.posts to authenticated;

-- ---------- 7. Tempo real ----------
-- Mural, conversas, lembretes e posts mudam na tela de todos na hora.
-- Presença (quem está na sala, em qual aba, digitando, chegando) não vai para o banco: passa só pelo canal ao vivo.
do $$ begin
  begin alter publication supabase_realtime add table public.avisos;    exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.mensagens; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.lembretes; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.posts;     exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.arquivos;  exception when duplicate_object then null; end;
end $$;
