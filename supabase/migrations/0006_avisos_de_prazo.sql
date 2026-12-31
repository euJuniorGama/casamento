-- Avisos de prazo no celular (Web Push). A função "avisos" envia; o cron chama às 9h e tenta de novo às 10h (Brasília).
create extension if not exists pg_net;
create extension if not exists pg_cron;

-- Quem é quem nas tarefas (tarefas.quem usa Cintia, Junior ou Os dois), qualquer que seja o nome escolhido no cadastro.
alter table public.membros add column papel text generated always as (case when nome ~* '^\s*c[ií]ntia' then 'Cintia' else 'Junior' end) stored;

create table public.aparelhos (
  endpoint text primary key check (length(endpoint) <= 1000 and endpoint ~ '^https://(web\.push\.apple\.com|fcm\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)/'),
  user_id uuid not null references public.membros(user_id) on delete cascade,
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  criado_em timestamptz not null default now()
);
create index on public.aparelhos (user_id);
-- O que já foi avisado: cada etapa de um prazo chega uma vez só por pessoa. Mudou o prazo, avisa de novo.
create table public.avisos_enviados (
  user_id uuid not null references public.membros(user_id) on delete cascade,
  tarefa text not null references public.tarefas(id) on delete cascade,
  prazo date not null,
  etapa text not null,
  em timestamptz not null default now(),
  primary key (user_id, tarefa, prazo, etapa)
);
create index on public.avisos_enviados (tarefa);
-- Chaves do envio. Criadas pela própria função no primeiro uso; ninguém logado consegue ler.
create table public.avisos_chaves (
  id int primary key default 1 check (id = 1),
  publica text, privada text,
  segredo text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')
);
insert into public.avisos_chaves default values;

alter table public.aparelhos enable row level security;
alter table public.avisos_enviados enable row level security;
alter table public.avisos_chaves enable row level security;
revoke all on public.aparelhos, public.avisos_enviados, public.avisos_chaves from anon, authenticated;
grant select, insert, update, delete on public.aparelhos, public.avisos_enviados, public.avisos_chaves to service_role;
grant select on public.tarefas, public.membros to service_role;

create function public.registra_aparelho(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.e_membro() then raise exception 'Sem acesso'; end if;
  insert into public.aparelhos (endpoint, user_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;
create function public.remove_aparelho(p_endpoint text) returns void
language sql security definer set search_path = '' as $$
  delete from public.aparelhos where endpoint = p_endpoint and user_id = auth.uid()
$$;
revoke all on function public.registra_aparelho(text, text, text), public.remove_aparelho(text) from public, anon;
grant execute on function public.registra_aparelho(text, text, text), public.remove_aparelho(text) to authenticated;

select cron.schedule('avisos-de-prazo', '0 12,13 * * *', $$
  select net.http_post(
    url := 'https://afxnvwdyvksjpyubrxio.supabase.co/functions/v1/avisos',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-segredo', (select segredo from public.avisos_chaves)),
    body := '{"acao":"diario"}'::jsonb, timeout_milliseconds := 20000)
$$);
