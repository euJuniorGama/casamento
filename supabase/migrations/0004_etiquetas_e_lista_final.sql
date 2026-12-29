-- Etiqueta de prioridade (texto livre curto, para poder juntar ou renomear no app) e escolha de quem será convidado de fato.
alter table public.convidados
  add column etiqueta text not null default '' check (length(etiqueta) <= 40),
  add column na_final boolean not null default false;
