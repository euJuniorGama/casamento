# Casamento

App para organizar o casamento a dois (PWA, sem build): `docs/` é o site inteiro. Banco e login no Supabase (projeto `casamento`).

- `docs/app.js`: painel, convidados, padrinhos, andamento dos convites, tarefas, orçamentos, financeiro e acesso. Orçamento aprovado é o registro de `fornecedores` com fase `Contratado`; o financeiro só lê esses. A divisão do teto por item está em `ITENS`; as porcentagens editadas ficam em `config.divisao`. O orçamento também aparece dentro da tarefa de contratar: vale a coluna `tarefa` (onde foi lançado) ou, vazia, o tipo deduzido do título da tarefa.
- `testes/medidas.mjs`: mede todas as telas e formulários em várias larguras, no Chromium e no WebKit. Rodar a cada mudança de tela.
- `supabase/functions/avisos`: avisos de prazo (Web Push). O cron `avisos-de-prazo` chama às 9h e 10h de Brasília; cada etapa chega uma vez por pessoa. Regras em `regras.ts`, testadas por `node testes/avisos.mjs`.
- `supabase/`: migração do banco e função `cadastro` (cria acesso ou troca senha com código de uso único).
- Só quem está na tabela `membros` lê ou grava. Mudanças de um aparelho aparecem no outro ao vivo.

Teste ponta a ponta, com Supabase falso: `node testes/navegador.mjs` (precisa do Playwright).

Publicação: GitHub Pages, pasta `docs/` do branch `main`, no endereço de `docs/CNAME`. Ao mudar arquivos da casca, suba a versão em `docs/sw.js`.
