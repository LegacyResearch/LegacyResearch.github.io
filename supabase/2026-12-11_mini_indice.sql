-- Mini índice (WIN) nas teses do pregão. Conferido pela equipe, como as teses livres.
alter table public.teses drop constraint if exists teses_ativo_check;
alter table public.teses add constraint teses_ativo_check check (ativo in ('ibov','win','usd','spx','ndx','brent','btc','livre'));
