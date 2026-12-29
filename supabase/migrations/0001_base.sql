-- Base do app do casamento. Só quem está em membros enxerga qualquer coisa.
create table public.membros (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nome text not null check (length(nome) between 1 and 40),
  criado_em timestamptz not null default now()
);
create table public.convites (
  codigo_hash text primary key,
  user_id uuid references auth.users(id) on delete cascade, -- preenchido = nova senha para quem já tem acesso
  expira_em timestamptz not null default now() + interval '7 days',
  usado_em timestamptz
);
create index on public.convites (user_id);

create table public.config (
  id text primary key default 'casamento' check (id = 'casamento'),
  data date,
  local text not null default '' check (length(local) <= 160),
  teto numeric(12,2) not null default 0 check (teto >= 0)
);
insert into public.config default values;

create table public.tarefas (
  id text primary key check (length(id) between 1 and 60),
  titulo text not null check (length(titulo) between 1 and 200),
  quem text not null default 'Os dois' check (quem in ('Os dois','Cintia','Junior')),
  prazo date,
  meses numeric(4,1) check (meses > 0), -- lista sugerida: prazo calculado a partir da data do casamento
  decisao boolean not null default false,
  obs text not null default '' check (length(obs) <= 4000),
  feita boolean not null default false,
  feita_em timestamptz,
  criada date not null default current_date
);
create table public.fornecedores (
  id text primary key check (length(id) between 1 and 60),
  nome text not null check (length(nome) between 1 and 120),
  tipo text not null default 'Outro' check (length(tipo) <= 40),
  fase text not null default 'Pesquisando' check (fase in ('Pesquisando','Orçamento recebido','Contratado','Descartado')),
  valor numeric(12,2) not null default 0 check (valor >= 0),
  contato text not null default '' check (length(contato) <= 200),
  pagamentos jsonb not null default '[]' check (jsonb_typeof(pagamentos) = 'array'), -- [{valor, vence, pago}]
  obs text not null default '' check (length(obs) <= 4000)
);
create table public.convidados (
  id text primary key check (length(id) between 1 and 60),
  nome text not null check (length(nome) between 1 and 160),
  pessoas int not null default 1 check (pessoas between 1 and 50),
  convite text not null default 'A convidar' check (convite in ('A convidar','Convidado','Confirmado','Não vai')),
  lado text not null default 'Os dois' check (lado in ('Os dois','Cintia','Junior')),
  fone text not null default '' check (length(fone) <= 40),
  obs text not null default '' check (length(obs) <= 2000)
);

create schema if not exists privado;
revoke all on schema privado from public, anon;
grant usage on schema privado to authenticated;
create function privado.e_membro() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.membros where user_id = (select auth.uid()))
$$;
revoke all on function privado.e_membro() from public, anon;
grant execute on function privado.e_membro() to authenticated;

revoke all on public.membros, public.convites, public.config, public.tarefas, public.fornecedores, public.convidados from anon, authenticated;
grant select on public.membros to authenticated;
grant select, update on public.config to authenticated;
grant select, insert, update, delete on public.tarefas, public.fornecedores, public.convidados to authenticated;
grant all on public.membros, public.convites to service_role;

alter table public.convites enable row level security;
alter table public.membros enable row level security;
create policy membros_ver on public.membros for select to authenticated using ((select privado.e_membro()));
do $$ declare t text; begin
  foreach t in array array['config','tarefas','fornecedores','convidados'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy so_membros on public.%I for all to authenticated using ((select privado.e_membro())) with check ((select privado.e_membro()))', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end $$;

-- Quem já tem acesso gera um código de uso único: para a outra pessoa entrar ou para trocar a senha.
create function public.criar_convite(para uuid default null) returns text
language plpgsql security definer set search_path = '' as $$
declare codigo text := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
begin
  if not privado.e_membro() then raise exception 'Sem acesso'; end if;
  if para is not null and not exists (select 1 from public.membros where user_id = para) then
    raise exception 'Pessoa não encontrada';
  end if;
  insert into public.convites (codigo_hash, user_id)
  values (encode(sha256(convert_to(codigo, 'UTF8')), 'hex'), para);
  return codigo;
end $$;
revoke all on function public.criar_convite(uuid) from public, anon;
grant execute on function public.criar_convite(uuid) to authenticated;
