-- Orçamento lançado dentro de uma tarefa. Vazio = o app liga pelo tipo. Sem chave estrangeira: apagar a tarefa não apaga o orçamento.
alter table public.fornecedores
  add column tarefa text not null default '' check (length(tarefa) <= 40);
