-- Estúdio de posts na Sala da Legacy: cada post do Calendário pode ter o link do Canva e uma etapa de produção.
-- Rodar uma vez no Supabase (SQL Editor). Só acrescenta colunas na tabela posts; não apaga nada.
alter table public.posts add column if not exists canva_url    text check (canva_url is null or canva_url ~ '^https://([a-z0-9-]+\.)?canva\.(com|link)/');
alter table public.posts add column if not exists etapa        text not null default 'producao' check (etapa in ('producao','pronto'));
alter table public.posts add column if not exists editando_por uuid references public.perfis on delete set null;   -- quem abriu no Canva pela sala
alter table public.posts add column if not exists editando_em  timestamptz;
