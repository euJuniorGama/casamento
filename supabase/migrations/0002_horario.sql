-- Horário da cerimônia, que pode estar provisório.
alter table public.config
  add column hora text not null default '' check (hora = '' or hora ~ '^([01][0-9]|2[0-3]):[0-5][0-9]$'),
  add column hora_certa boolean not null default false;
