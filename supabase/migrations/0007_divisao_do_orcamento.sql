-- Divisão do teto por item, em porcentagem ({"Local": 10, ...}). Nula = a divisão padrão do app.
alter table public.config add column divisao jsonb check (divisao is null or jsonb_typeof(divisao) = 'object');
-- Item da divisão em que o orçamento conta. Vazio = o app escolhe pelo tipo.
alter table public.fornecedores add column item text not null default '' check (length(item) <= 40);
