-- Gastos do casamento: cada um mora num item da divisão e é ligado à tarefa que o resolve. Uma tarefa pode ter vários gastos.
-- Os orçamentos (fornecedores) pertencem a um gasto. As colunas tipo, tarefa e item de fornecedores deixaram de ser usadas.
create table public.gastos (
  id text primary key check (length(id) between 1 and 60),
  nome text not null check (length(nome) between 1 and 120),
  item text not null check (length(item) between 1 and 40),
  tarefa text not null default '' check (length(tarefa) <= 60), -- vazio = só reserva. Sem chave estrangeira: apagar a tarefa não apaga o gasto
  ordem int not null default 100
);
alter table public.gastos enable row level security;
revoke all on public.gastos from anon, authenticated;
grant select, insert, update, delete on public.gastos to authenticated;
create policy so_membros on public.gastos for all to authenticated using ((select privado.e_membro())) with check ((select privado.e_membro()));
alter publication supabase_realtime add table public.gastos;
alter table public.fornecedores add column gasto text not null default '' check (length(gasto) <= 60);

-- Tarefas que faltavam na lista aprovada pelo Junior em 02/01/2027.
insert into public.tarefas (id, titulo, meses, quem) values
  ('sug-26', 'Contratar mobiliário e louças, se o local não tiver', 6, 'Os dois'),
  ('sug-27', 'Encomendar as lembranças', 3, 'Os dois'),
  ('sug-28', 'Contratar som e iluminação', 6, 'Os dois'),
  ('sug-29', 'Encomendar os convites dos padrinhos', 7, 'Os dois'),
  ('sug-30', 'Encomendar cardápio e placas', 2, 'Os dois'),
  ('sug-31', 'Contratar assessoria e cerimonial', 9, 'Os dois'),
  ('sug-32', 'Contratar transporte', 3, 'Os dois')
on conflict (id) do nothing;
insert into public.gastos (id, nome, item, tarefa, ordem) values
  ('g-local', 'Aluguel do espaço', 'Local', 'sug-4', 1),
  ('g-buffet', 'Buffet', 'Gastronomia', 'sug-6', 2),
  ('g-equipe', 'Equipe de serviço', 'Gastronomia', 'sug-6', 3),
  ('g-deco', 'Decoração e flores', 'Decoração', 'sug-9', 4),
  ('g-moveis', 'Mobiliário e louças', 'Decoração', 'sug-26', 5),
  ('g-bebidas', 'Bebidas', 'Bebidas', 'sug-6', 6),
  ('g-bolo', 'Bolo e doces', 'Sobremesas e lembranças', 'sug-16', 7),
  ('g-lembrancas', 'Lembranças', 'Sobremesas e lembranças', 'sug-27', 8),
  ('g-celebrante', 'Celebrante', 'Cerimônia', 'sug-3', 9),
  ('g-cartorio', 'Taxas do cartório', 'Cerimônia', 'sug-18', 10),
  ('g-foto', 'Fotografia', 'Foto e vídeo', 'sug-7', 11),
  ('g-video', 'Vídeo', 'Foto e vídeo', 'sug-7', 12),
  ('g-musica', 'Música', 'Audiovisual e entretenimento', 'sug-8', 13),
  ('g-som', 'Som e iluminação', 'Audiovisual e entretenimento', 'sug-28', 14),
  ('g-convites', 'Convites', 'Papelaria', 'sug-17', 15),
  ('g-conv-padrinhos', 'Convites dos padrinhos', 'Papelaria', 'sug-29', 16),
  ('g-cardapio', 'Cardápio e placas', 'Papelaria', 'sug-30', 17),
  ('g-roupa-cintia', 'Roupa da Cintia', 'Noivos', 'sug-10', 18),
  ('g-roupa-junior', 'Roupa do Junior', 'Noivos', 'sug-13', 19),
  ('g-aliancas', 'Alianças', 'Noivos', 'sug-15', 20),
  ('g-cabelo', 'Cabelo e maquiagem', 'Noivos', 'sug-21', 21),
  ('g-assessoria', 'Assessoria e cerimonial do dia', 'Assessoria e cerimonial', 'sug-31', 22),
  ('g-transporte', 'Transporte', 'Outros e reserva', 'sug-32', 23),
  ('g-imprevistos', 'Imprevistos', 'Outros e reserva', '', 24);
