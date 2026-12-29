-- Padrinhos fazem parte da lista de convidados, com um pedido próprio.
alter table public.convidados
  add column padrinho boolean not null default false,
  add column pedido text not null default 'A pedir' check (pedido in ('A pedir','Pedido feito','Aceitou','Não pode'));

-- Andamento das artes: um convite geral e um dos padrinhos.
create table public.artes (
  id text primary key check (id in ('padrinhos','geral')),
  fase text not null default 'Definir o texto' check (fase in ('Definir o texto','Criar a arte','Aprovar a arte','Produzir','Entregar','Concluído')),
  prazo date, -- quando os convites precisam estar entregues
  link text not null default '' check (length(link) <= 500),
  obs text not null default '' check (length(obs) <= 4000)
);
insert into public.artes (id) values ('padrinhos'), ('geral');
revoke all on public.artes from anon, authenticated;
grant select, update on public.artes to authenticated;
alter table public.artes enable row level security;
create policy so_membros on public.artes for all to authenticated using ((select privado.e_membro())) with check ((select privado.e_membro()));
alter publication supabase_realtime add table public.artes;
