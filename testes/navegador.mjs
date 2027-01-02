// Ponta a ponta com um Supabase falso em memória: node testes/navegador.mjs [pasta das fotos]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import assert from 'node:assert';
import { falso } from './falso.mjs';
const { chromium } = createRequire(process.env.NODE_PATH ? process.env.NODE_PATH + '/' : import.meta.url)('playwright');
const fotos = process.argv[2] || '/tmp/fotos'; await mkdir(fotos, { recursive: true });
const docs = new URL('../docs', import.meta.url).pathname;
const TIPO = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/json' };
const srv = createServer(async (r, w) => {
  let p = r.url.split('?')[0]; if (p === '/') p = '/index.html';
  try { const b = await readFile(join(docs, p)); w.setHeader('content-type', TIPO[extname(p)] || 'text/plain'); w.end(b); } catch { w.statusCode = 404; w.end(); }
}).listen(0);
const url = `http://localhost:${srv.address().port}/`;

const nav = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const erros = [];
async function abrir(viewport) {
  const c = await nav.newContext({ viewport, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block', deviceScaleFactor: 1 });
  const p = await c.newPage(); p.setDefaultTimeout(6000); p.on('pageerror', (e) => erros.push(e.message)); p.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  await p.route('**/vendor/supabase.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `(${falso})()` }));
  await p.goto(url); return p;
}
const p = await abrir({ width: 390, height: 844 });
const foto = async (n) => { await p.waitForTimeout(150); await p.screenshot({ path: `${fotos}/${n}.png`, fullPage: !n.includes('dlg') }); };
const larga = async (q) => assert.equal(await q.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, 'rolagem lateral');
const txt = (s) => p.locator(s).innerText();

// entrada
await p.fill('#e-email', 'a@exemplo.com'); await p.fill('#e-senha', 'errada12'); await p.click('#f-entrar .pri');
await p.waitForFunction(() => document.querySelector('#e-erro').textContent.includes('não conferem')); await foto('01-entrar');
await p.click('text=Tenho um código'); await p.fill('#e-cod', 'X'); await p.fill('#e-nome', 'Junior'); await p.fill('#e-email', 'a@exemplo.com'); await p.fill('#e-senha', 'certa1234'); await p.click('#f-entrar .pri');
await p.waitForSelector('#comeco .cartao'); await p.waitForTimeout(400); await foto('02-vazio'); await larga(p);

// data: 200 dias à frente
const em = (n) => p.evaluate((n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }, n);
await p.click('#contagem [data-cfg]'); await p.fill('[name=data]', await em(200)); await p.fill('[name=hora]', '16:00'); await p.fill('[name=teto]', '40 mil'); await p.click('dialog .pri');
assert.match(await txt('#erro'), /Confira o teto/); await p.fill('[name=teto]', '40.000,00'); await p.click('dialog .pri');
await p.waitForSelector('.conta b'); assert.equal(await txt('.conta b'), '200'); assert.match(await txt('#contagem'), /às 16:00 \(a\sconfirmar\)/); assert.equal(await p.evaluate(() => T.config[0].teto), 40000);

// lista sugerida, tarefa rápida, concluir
await p.click('[data-sugerir]'); await p.waitForFunction(() => T.tarefas.length === 33); await p.waitForSelector('#l-tarefas li');
assert.equal(await p.locator('#sugerir').isVisible(), false);
await p.fill('#r-tarefa', '<img src=x onerror=alert(1)>'); await p.press('#r-tarefa', 'Enter'); await p.waitForFunction(() => T.tarefas.length === 34);
assert.equal(await p.locator('#l-tarefas img').count(), 0);
await p.locator('[data-feita=sug-0]').click(); await p.waitForFunction(() => T.tarefas.find((t) => t.id === 'sug-0').feita); await p.waitForSelector('text=Concluídas');
await p.locator('#l-tarefas [data-abre="tarefas/sug-6"]').click(); await foto('03-dlg-tarefa'); await p.fill('[name=prazo]', await em(3)); await p.selectOption('[name=quem]', 'Cintia'); await p.click('dialog .acoes .pri');
await p.waitForFunction(() => T.tarefas.find((t) => t.id === 'sug-6').quem === 'Cintia'); await foto('04-tarefas'); await larga(p);

// fornecedor com pagamentos
await p.click('#abre-menu'); await p.waitForTimeout(300); await foto('14-dlg-menu'); await p.click('#menu [data-tab=orcamentos]'); assert.equal(await p.evaluate(() => document.querySelector('#menu').inert), true); await p.click('#mais'); await p.waitForTimeout(300); await foto('15-dlg-mais'); await p.click('dialog [data-novo=fornecedores]'); await p.fill('[name=nome]', 'Fornecedor de teste'); await p.selectOption('[name=gasto]', 'g-local'); await p.click('dialog summary'); await p.selectOption('[name=fase]', 'Contratado'); await p.fill('[name=valor]', '12.500,50');
await p.click('[data-mais]'); await p.fill('[name=p-valor]', '20000'); await p.check('[name=p-pago]'); await p.click('dialog .pri'); assert.match(await txt('#erro'), /somam/);
await p.fill('[name=p-valor]', '2.500,50'); await p.click('[data-mais]'); await p.locator('[name=p-valor]').nth(1).fill('10000'); await p.locator('[name=p-vence]').nth(1).fill(await em(10)); await foto('05-dlg-fornecedor'); await p.click('dialog .pri');
await p.waitForSelector('#l-orcamentos li');
// aprovar: exige valor, pergunta pelos concorrentes e alimenta o financeiro
const orc = async (nome, tipo, valor) => { await p.click('#orcamentos .primeiro'); await p.fill('[name=nome]', nome); if (tipo) await p.selectOption('[name=gasto]', { label: tipo }); await p.fill('[name=valor]', valor); await p.click('dialog .pri'); await p.waitForSelector(`#l-orcamentos >> text=${nome}`); };
await orc('Buffet A Teste', 'Buffet', '9.000'); await orc('Buffet B Teste', 'Buffet', '8.000'); await orc('Buffet C Teste', 'Buffet', '');
assert.equal(await p.locator('text=Menor valor').count(), 1); await foto('17-orcamentos'); await larga(p);
const bt = (acao, nome) => p.locator('.orc', { hasText: nome }).locator(`[data-${acao}]`);
await bt('aprova', 'Buffet C').click(); assert.match(await txt('#erro'), /Informe o valor/); await p.click('[data-fecha]');
await bt('recusa', 'Buffet C').click(); await p.waitForFunction(() => T.fornecedores.some((x) => x.fase === 'Descartado')); await p.click('text=Desfazer'); await p.waitForFunction(() => !T.fornecedores.some((x) => x.fase === 'Descartado')); await p.waitForTimeout(60);
await bt('aprova', 'Buffet B').click(); await p.waitForSelector('#recusa-resto'); await p.waitForTimeout(300); await foto('18-dlg-aprovado'); await p.click('#recusa-resto'); await p.waitForFunction(() => T.fornecedores.filter((x) => x.fase === 'Descartado').length === 2 && !document.querySelector('#dlg').open);
await p.click('#abre-menu'); await p.waitForTimeout(300); await p.click('#menu [data-tab=financeiro]'); await p.waitForTimeout(300); await foto('19-financeiro'); await larga(p);
const fatia = (nome) => p.locator('.fatia', { has: p.locator('h3', { hasText: nome }) }).innerText();
assert.equal(await p.locator('.fatia').count(), 12); assert.equal(await p.locator('.fatia li').count(), 24); assert.match(await fatia('Gastronomia'), /Buffet[\s\S]*Buffet B Teste[\s\S]*8\.000[\s\S]*Aprovado[\s\S]*Equipe de serviço[\s\S]*A orçar/); assert.doesNotMatch(await txt('#financeiro'), /Buffet A|Lua de mel/i); assert.match(await fatia('Outros'), /Imprevistos[\s\S]*Reserva/);
const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#baixar')]); const csv = await readFile(await dl.path(), 'utf8'); assert.match(csv, /"Total";"";"";"";"20500,50";"2500,50";"18000,00"/); assert.match(csv, /"A pagar"/); assert.match(csv, /"Gastronomia";"Buffet";"Aprovado";"Buffet B Teste";"8000,00";"0,00";"8000,00";"Contratar buffet e bebidas"/); assert.match(csv, /"Papelaria";"Convites";"A orçar"/);
// pagamento marcado dentro do gasto
await p.click('#divisao [data-abre="gastos/g-local"]'); assert.match(await txt('#orc-lista'), /Visitar e escolher o local[\s\S]*Pagamentos/); await p.waitForTimeout(250); await foto('34-dlg-gasto'); await p.click('#orc-lista [data-paga]'); await p.waitForFunction(() => T.fornecedores.some((x) => (x.pagamentos || []).filter((y) => y.pago).length === 2)); await p.click('text=Desfazer'); await p.waitForFunction(() => !T.fornecedores.some((x) => (x.pagamentos || []).filter((y) => y.pago).length === 2)); await p.waitForTimeout(60); await p.click('[data-fecha]'); await p.waitForFunction(() => !document.querySelector('#dlg').open);
await p.evaluate(() => { T.fornecedores = T.fornecedores.filter((x) => x.gasto !== 'g-buffet'); remoto('fornecedores'); }); await p.waitForFunction(() => !document.querySelector('#divisao').innerText.includes('Buffet B'));
const r = await txt('#resumo'); assert.match(r, /12\.500,50/); assert.match(r, /2\.500,50/); assert.match(r, /10\.000/); assert.match(r, /27\.499,50/); await foto('06-fornecedores'); await larga(p);

// orçamento dentro da tarefa: um registro só, visto nos dois lugares
const forn = (nome) => p.evaluate((n) => T.fornecedores.find((x) => x.nome === n), nome);
const lanca = async (nome, valor, det, tipo) => { await p.fill('#o-nome', nome); await p.fill('#o-valor', valor); if (tipo) await p.selectOption('#o-gasto', { label: tipo }); if (det) { await p.click('[data-det]'); await p.fill('#o-obs', det); } };
const entrou = (nome) => p.waitForFunction((n) => document.querySelector('#orc-lista')?.innerText.includes(n), nome);
const dlgFechado = () => p.waitForFunction(() => !document.querySelector('#dlg').open);
await p.click('#barra [data-tab=tarefas]'); const linha = (id) => p.locator(`#l-tarefas [data-abre="tarefas/${id}"]`);
assert.match(await linha('sug-6').innerText(), /A orçar/); assert.doesNotMatch(await linha('sug-25').innerText(), /orçamento/);
await linha('sug-6').click(); await p.waitForTimeout(300); await foto('23-dlg-tarefa-vazia'); await p.fill('[name=obs]', 'rascunho da tarefa');
await p.click('[data-lanca]'); assert.match(await txt('#o-erro'), /nome do fornecedor/); await lanca('Buffet X Teste', '9 mil'); await p.click('[data-lanca]'); assert.match(await txt('#o-erro'), /Confira o valor/);
await p.evaluate(() => { falha = true; }); await p.fill('#o-valor', '9.000'); await p.click('[data-lanca]'); await p.waitForSelector('dialog #toast:not([hidden])'); assert.equal(await p.inputValue('#o-nome'), 'Buffet X Teste'); await p.evaluate(() => { falha = false; });
await lanca('Buffet X Teste', '9.000', 'Jantar para 80 pessoas, com garçons'); await p.waitForTimeout(100); await foto('24-dlg-tarefa-detalhes'); await p.click('[data-lanca]'); await entrou('Buffet X Teste');
let x = await forn('Buffet X Teste'); assert.deepEqual([x.gasto, x.valor, x.obs, x.fase], ['g-buffet', 9000, 'Jantar para 80 pessoas, com garçons', 'Orçamento recebido']);
await lanca('Buffet Y Teste', '8.000'); await p.press('#o-valor', 'Enter'); await entrou('Buffet Y Teste'); assert.equal(await p.evaluate(() => T.fornecedores.filter((x) => x.gasto === 'g-buffet').length), 2);
await lanca('Bebidas Z Teste', '3.000', null, 'Bebidas');
await p.waitForTimeout(100); await foto('25-dlg-tarefa-orcamentos'); assert.equal(await p.evaluate(() => { const d = document.querySelector('#dlg'); return d.scrollWidth > d.clientWidth; }), false);
// abrir um orçamento e voltar mantém o que estava digitado
await p.locator('#orc-lista [data-abre]', { hasText: 'Buffet X' }).click(); assert.equal(await p.inputValue('[name=obs]'), 'Jantar para 80 pessoas, com garçons'); assert.equal(await p.inputValue('[name=gasto]'), 'g-buffet'); await p.fill('[name=contato]', '@buffetx'); await foto('26-dlg-orcamento'); await p.click('dialog .acoes .pri');
await p.waitForSelector('#o-nome'); assert.equal(await p.inputValue('#o-nome'), 'Bebidas Z Teste'); assert.equal(await p.inputValue('#o-gasto'), 'g-bebidas'); assert.equal(await p.inputValue('[name=obs]'), 'rascunho da tarefa'); assert.equal((await forn('Buffet X Teste')).contato, '@buffetx');
// salvar a tarefa leva junto o orçamento digitado
await p.click('dialog .acoes .pri'); await dlgFechado(); assert.equal((await forn('Bebidas Z Teste')).gasto, 'g-bebidas'); assert.equal(await p.evaluate(() => T.tarefas.find((t) => t.id === 'sug-6').obs), 'rascunho da tarefa'); await p.waitForTimeout(100); assert.match(await linha('sug-6').innerText(), /3 orçamentos/); await foto('27-tarefas-orcamentos'); await larga(p);
// aprovar dentro da tarefa pergunta pelos rivais, volta, e sugere concluir só com tudo aprovado
await linha('sug-6').click(); await p.locator('#orc-lista .orc', { hasText: 'Buffet Y' }).locator('[data-aprova]').click(); await p.waitForSelector('#recusa-resto'); await p.click('#recusa-resto'); await p.waitForSelector('#orc-lista'); assert.equal((await forn('Buffet X Teste')).fase, 'Descartado'); assert.equal(await p.locator('[data-conclui]').count(), 0); await p.click('[data-fecha]'); await dlgFechado();
await p.evaluate(() => { location.hash = 'orcamentos'; }); await p.waitForSelector('#l-orcamentos >> text=Jantar para 80'); await foto('28-orcamentos'); await larga(p);
await bt('aprova', 'Bebidas Z').last().click(); await p.waitForSelector('text=Entrou em Bebidas'); assert.equal(await p.locator('dialog [data-conclui]').count(), 0); await p.click('text=Desfazer'); await p.waitForFunction(() => T.fornecedores.find((x) => x.nome === 'Bebidas Z Teste').fase === 'Orçamento recebido'); await p.waitForTimeout(60);
// gasto com orçamento não pode ser apagado; o que não vai existir pode, e aí a tarefa pode ser concluída
await p.evaluate(() => { location.hash = 'financeiro'; }); await p.click('#divisao [data-abre="gastos/g-bebidas"]'); await p.click('[data-apagar]'); await p.waitForSelector('text=Este gasto tem orçamentos'); await p.click('[data-fecha]'); await dlgFechado(); await p.click('#divisao [data-abre="gastos/g-equipe"]'); await p.click('[data-apagar]'); await p.waitForFunction(() => !T.gastos.some((g) => g.id === 'g-equipe')); await dlgFechado(); await p.evaluate(() => { location.hash = 'orcamentos'; }); await p.waitForSelector('#l-orcamentos >> text=Jantar para 80');
await bt('aprova', 'Bebidas Z').last().click(); await p.waitForSelector('dialog [data-conclui]'); assert.equal(await p.evaluate(() => T.tarefas.find((t) => t.id === 'sug-6').feita), false); await p.click('dialog [data-conclui]'); await dlgFechado(); assert.equal(await p.evaluate(() => T.tarefas.find((t) => t.id === 'sug-6').feita), true); await p.click('text=Desfazer'); await p.waitForFunction(() => !T.tarefas.find((t) => t.id === 'sug-6').feita); await p.waitForTimeout(60);
// lançado na aba aparece na tarefa; mudar o tipo desliga da tarefa antiga
await orc('Banda Teste', 'Música', '4.000'); await p.click('#barra [data-tab=tarefas]'); await linha('sug-8').click(); assert.match(await txt('#orc-lista'), /Banda Teste/); assert.equal(await p.locator('#o-gasto').count(), 0); await p.click('[data-fecha]'); await dlgFechado();
await linha('sug-6').click(); await p.locator('#orc-lista [data-abre]', { hasText: 'Buffet X' }).click(); await p.selectOption('[name=gasto]', 'g-local'); await p.click('dialog .acoes .pri'); await p.waitForSelector('#orc-lista'); assert.doesNotMatch(await txt('#orc-lista'), /Buffet X/); assert.equal((await forn('Buffet X Teste')).gasto, 'g-local'); await p.click('[data-fecha]'); await dlgFechado();
// roupas: cada tarefa com os seus, sem disputa entre elas
await linha('sug-10').click(); await lanca('Vestido Teste', '5.000'); await p.click('[data-lanca]'); await entrou('Vestido Teste'); await p.click('[data-fecha]'); await dlgFechado(); await linha('sug-13').click(); assert.doesNotMatch(await txt('#orc-lista'), /Vestido/); await p.click('[data-fecha]'); await dlgFechado();
// tocar em "A orçar" já abre o lançamento naquele gasto; tocar no selo Aprovado abre o gasto
await p.evaluate(() => { location.hash = 'financeiro'; }); await p.click('[data-orca="g-som"]'); assert.equal(await txt('#dlg-t'), 'Som e iluminação'); assert.equal(await p.evaluate(() => document.activeElement.id), 'o-nome'); await p.waitForTimeout(250); await foto('36-dlg-orcar'); await p.keyboard.type('Som Teste'); await p.fill('#o-valor', '1.500'); await p.click('[data-lanca]'); await entrou('Som Teste'); assert.equal((await forn('Som Teste')).gasto, 'g-som'); await p.click('[data-fecha]'); await dlgFechado();
await p.locator('#divisao li', { hasText: 'Aluguel do espaço' }).locator('.selo').click(); assert.equal(await txt('#dlg-t'), 'Aluguel do espaço'); await p.click('[data-fecha]'); await dlgFechado();
// um leva ao outro, e voltar não empilha
await p.evaluate(() => { location.hash = 'financeiro'; }); await p.click('#divisao [data-abre="gastos/g-deco"]'); await p.click('#orc-lista [data-abre="tarefas/sug-9"]'); assert.equal(await p.inputValue('[name=titulo]'), 'Contratar decoração e flores'); await p.click('#orc-lista [data-abre="gastos/g-deco"]'); await p.waitForFunction(() => document.querySelector('#dlg-t')?.textContent === 'Decoração e flores'); await lanca('Flor Teste', '3.000', 'Arranjos'); await p.click('[data-lanca]'); await entrou('Flor Teste'); await p.click('[data-fecha]'); await dlgFechado(); await p.click('#barra [data-tab=tarefas]'); await linha('sug-9').click(); assert.match(await txt('#orc-lista'), /Flor Teste/); await p.click('[data-fecha]'); await dlgFechado();
// tarefa nova vira gasto; gasto novo cria a tarefa; tarefa sem custo fica fora do financeiro
await p.fill('#r-tarefa', 'Contratar os fogos'); await p.press('#r-tarefa', 'Enter'); await p.click('#toast button'); assert.equal(await p.inputValue('[name=nome]'), 'Fogos'); await p.selectOption('[name=item]', 'Audiovisual e entretenimento'); await p.click('dialog .acoes .pri'); await p.waitForFunction(() => T.gastos.some((g) => g.nome === 'Fogos' && T.tarefas.some((t) => t.id === g.tarefa && t.titulo === 'Contratar os fogos'))); await dlgFechado();
await p.evaluate(() => { location.hash = 'financeiro'; }); await p.click('[data-novo=gastos]'); await p.waitForTimeout(250); await foto('35-dlg-gasto-novo'); await p.fill('[name=nome]', 'Gerador'); await p.click('dialog .acoes .pri'); await p.waitForFunction(() => T.gastos.some((g) => g.nome === 'Gerador' && T.tarefas.some((t) => t.id === g.tarefa && t.titulo === 'Contratar gerador'))); await dlgFechado(); await p.waitForTimeout(80); assert.match(await fatia('Outros'), /Gerador[\s\S]*A orçar/);
await p.click('#barra [data-tab=tarefas]'); await linha('sug-2').click(); assert.equal(await p.locator('#o-nome').count(), 0); await p.click('[data-gasto]'); await p.click('[data-fecha]'); await p.waitForSelector('[name=titulo]'); await p.click('[data-fecha]'); await dlgFechado();
await p.evaluate(() => { T.fornecedores = T.fornecedores.filter((x) => x.nome === 'Fornecedor de teste'); T.tarefas = T.tarefas.filter((t) => t.titulo !== 'Contratar os fogos' && t.titulo !== 'Contratar gerador'); T.gastos = T.gastos.filter((g) => g.id.startsWith('g-')); remoto('gastos'); T.tarefas.find((t) => t.id === 'sug-6').obs = ''; remoto('fornecedores'); remoto('tarefas'); }); await p.waitForTimeout(100);

// convidados colados, sem repetir; confirmar, apagar e desfazer
await p.click('#barra [data-tab=convidados]'); await p.click('#l-convidados [data-colar]'); await p.fill('[name=nomes]', '1. Ana Teste\n- Bruno Teste\n\nana teste\nFamília Teste'); await p.click('dialog .pri');
await p.waitForFunction(() => T.convidados.length === 3 && !document.querySelector('#dlg').open);
await p.click('text=Família Teste'); await p.fill('[name=pessoas]', '4'); await p.selectOption('[name=convite]', 'Confirmado'); await p.click('dialog .pri'); await p.waitForFunction(() => T.convidados.some((g) => g.pessoas === 4));
await p.click('text=Bruno Teste'); await p.click('[data-apagar]'); await p.waitForFunction(() => T.convidados.length === 2); await p.click('text=Desfazer'); await p.waitForFunction(() => T.convidados.length === 3);
await p.waitForSelector('text=Bruno Teste'); await foto('07-convidados'); await larga(p);
await p.fill('#busca', 'fam'); await p.waitForFunction(() => document.querySelectorAll('#l-convidados li').length === 1); await p.fill('#busca', '');

// etiquetas e lista final
await p.waitForTimeout(100); assert.equal(await p.evaluate(() => T.convidados.find((g) => g.nome === 'Família Teste').na_final), true);
await p.click('[data-etiquetar]'); assert.match(await txt('dialog'), /Ana Teste/); await p.click('[data-poe="Indispensável"]'); await p.waitForFunction(() => document.querySelector('#dlg-t').textContent === 'Bruno Teste'); await p.waitForTimeout(300); await foto('20-dlg-etiqueta'); await p.click('[data-pula]');
await p.waitForFunction(() => document.querySelector('#dlg-t').textContent === 'Família Teste'); await p.click('[data-poe="Vai ser legal ter lá"]'); await p.waitForFunction(() => !document.querySelector('#dlg').open); assert.equal(await p.evaluate(() => T.convidados.filter((g) => g.etiqueta).length), 2);
await p.locator('li', { hasText: 'Bruno Teste' }).locator('[data-etq]').click(); await p.click('[data-poe="Não acontece sem"]'); await p.waitForFunction(() => T.convidados.every((g) => g.etiqueta)); await p.waitForTimeout(100); await foto('21-ampla'); await larga(p);
await p.click('#f-convidados [data-filtro="Indispensável"]'); await p.click('[data-todos-final]'); await p.waitForFunction(() => T.convidados.filter((g) => g.na_final).length === 2); await p.click('text=Desfazer'); await p.waitForFunction(() => T.convidados.filter((g) => g.na_final).length === 1); await p.waitForTimeout(60);
await p.click('#f-convidados [data-filtro=Todos]'); await p.locator('li', { hasText: 'Ana Teste' }).locator('[data-final]').click(); await p.waitForFunction(() => T.convidados.filter((g) => g.na_final).length === 2);
await p.locator('li', { hasText: 'Família Teste' }).locator('[data-final]').click(); await p.waitForSelector('text=já foi convidada');
await p.click('[data-lista=final]'); await p.waitForFunction(() => document.querySelectorAll('#l-convidados li').length === 2); await foto('22-final'); await larga(p); await p.click('[data-lista=ampla]');

// padrinhos e convites
await p.click('#abre-menu'); await p.waitForTimeout(300); await p.click('#menu [data-tab=padrinhos]'); await p.waitForSelector('text=Nenhum padrinho'); await p.click('#l-padrinhos [data-colar]'); assert.equal(await p.isChecked('[name=padrinho]'), true); await p.fill('[name=nomes]', 'Casal Padrinho Teste'); await p.click('dialog .pri');
await p.click('text=Casal Padrinho Teste'); await p.selectOption('[name=pedido]', 'Aceitou'); await foto('12-dlg-convidado'); await p.click('dialog .pri'); await p.waitForFunction(() => T.convidados.some((g) => g.padrinho && g.pedido === 'Aceitou')); await p.waitForSelector('#l-padrinhos .selo.ok'); await foto('13-padrinhos'); await larga(p);
await p.click('#barra [data-tab=inicio]'); await p.waitForFunction(() => document.querySelector('.az-padrinhos').innerText.includes('1 aceitou')); await p.click('.az-convites');
await p.click('[data-abre="artes/padrinhos"]'); await p.selectOption('[name=fase]', 'Criar a arte'); await p.fill('[name=link]', 'javascript:alert(1)'); await p.click('dialog .pri'); assert.match(await txt('#erro'), /https/); await p.fill('[name=link]', 'https://exemplo.com/a'); await p.click('dialog .pri');
await p.waitForSelector('.agora:has-text("Criar a arte")'); await p.click('[data-avanca=padrinhos]'); await p.waitForFunction(() => T.artes[0].fase === 'Aprovar a arte'); await p.click('text=Desfazer'); await p.waitForFunction(() => T.artes[0].fase === 'Criar a arte'); await foto('16-convites'); await larga(p); await p.click('#barra [data-tab=convidados]');

// mudança vinda do outro aparelho e falha de rede sem perder o que foi digitado
await p.evaluate(() => { T.convidados.push({ id: 'r1', nome: 'Remota Teste', pessoas: 1, convite: 'A convidar', lado: 'Cintia', fone: '', obs: '' }); remoto('convidados'); }); await p.waitForSelector('text=Remota Teste');
await p.click('#barra [data-tab=tarefas]'); await p.evaluate(() => { falha = true; }); await p.fill('#r-tarefa', 'não perder'); await p.press('#r-tarefa', 'Enter'); await p.waitForSelector('text=Não foi salvo'); assert.equal(await p.inputValue('#r-tarefa'), 'não perder'); await p.evaluate(() => { falha = false; }); await p.fill('#r-tarefa', '');

await p.click('#barra [data-tab=inicio]'); await p.waitForTimeout(4200); await foto('08-inicio'); await larga(p);
await p.click('#abre-menu'); await p.waitForTimeout(300); await p.click('#convidar'); await p.click('text=Dar acesso a outra pessoa'); await p.waitForSelector('.codigo'); assert.equal(await txt('.codigo'), 'ABCD-1234-EF56'); await foto('09-dlg-acesso'); await p.click('[data-fecha]');
await p.setViewportSize({ width: 1280, height: 860 }); await foto('10-inicio-pc'); await larga(p);
await p.click('#menu [data-tab=financeiro]'); await foto('11-financeiro-pc'); await p.setViewportSize({ width: 360, height: 740 }); for (const t of ['inicio', 'tarefas', 'orcamentos', 'financeiro', 'convidados', 'padrinhos', 'convites']) { await p.click('#abre-menu'); await p.waitForTimeout(300); await p.click(`#menu [data-tab=${t}]`); await larga(p); }
// divisão do orçamento: teto de 40 mil, item pelo tipo, item trocado à mão e porcentagens editadas
await p.evaluate(() => { const f = (id, nome, gasto, fase, valor) => ({ id, nome, gasto, fase, valor, contato: '', pagamentos: [], obs: '' }); T.fornecedores = [f('d1', 'Buffet D Teste', 'g-buffet', 'Orçamento recebido', 5000), f('d2', 'Foto D Teste', 'g-foto', 'Contratado', 4500), f('d3', 'Van D Teste', 'g-transporte', 'Contratado', 500)]; remoto('fornecedores'); });
await p.evaluate(() => { location.hash = 'orcamentos'; }); await bt('aprova', 'Buffet D').click(); await p.waitForSelector('text=Entrou em Gastronomia, que ainda tem'); await p.evaluate(() => { location.hash = 'financeiro'; }); await p.waitForFunction(() => location.hash === '#financeiro' && !document.querySelector('#financeiro').hidden && /Resta/.test([...document.querySelectorAll('.fatia')][1]?.innerText)); // espera repintar
assert.equal(await p.locator('.fatia').count(), 12); assert.match(await fatia('Gastronomia'), /7\.200[\s\S]*18%, aprovado[\s\S]*5\.000[\s\S]*Resta[\s\S]*2\.200/); assert.match(await fatia('Foto e vídeo'), /Passou[\s\S]*500/); assert.match(await fatia('Outros e reserva'), /aprovado[\s\S]*500/); await foto('32-divisao'); await larga(p);
await p.click('#divisao [data-abre="gastos/g-transporte"]'); await p.click('dialog summary'); await p.selectOption('[name=item]', 'Noivos'); await p.click('dialog .acoes .pri'); await dlgFechado(); assert.equal(await p.evaluate(() => T.gastos.find((g) => g.id === 'g-transporte').item), 'Noivos'); await p.waitForTimeout(100); assert.match(await fatia('Noivos'), /aprovado[\s\S]*Van D Teste/); assert.doesNotMatch(await fatia('Outros e reserva'), /aprovado/);
await p.click('[data-divide]'); assert.match(await txt('#pct-soma'), /Soma: 100%/); await p.fill('[data-pct="0"]', '12'); assert.match(await txt('#pct-soma'), /Sobram 2%/); await p.click('#pct-salva'); assert.match(await txt('#erro'), /100%/); await p.fill('[data-pct="1"]', '16'); await p.waitForTimeout(250); await foto('33-dlg-porcentagens'); await p.click('#pct-salva'); await dlgFechado(); assert.equal(await p.evaluate(() => T.config[0].divisao.Gastronomia), 16); await p.waitForTimeout(100); assert.match(await fatia('Gastronomia'), /6\.400/);
// número no ícone e avisos: só as tarefas de quem entrou
await p.evaluate(() => { window.selo = null; navigator.setAppBadge = async (n) => { selo = n; }; navigator.clearAppBadge = async () => { selo = 0; }; });
const prazo = async (l) => { const ds = await Promise.all(l.map((x) => em(x[1]))); await p.evaluate(([l, ds]) => { T.tarefas.forEach((t) => { t.prazo = null; }); l.forEach(([id, , quem, feita], i) => Object.assign(T.tarefas.find((t) => t.id === id), { prazo: ds[i], quem, feita: !!feita })); remoto('tarefas'); }, [l, ds]); };
await prazo([['sug-1', 0, 'Os dois'], ['sug-2', 3, 'Junior'], ['sug-3', -4, 'Junior'], ['sug-4', 1, 'Cintia'], ['sug-5', 4, 'Os dois'], ['sug-6', 0, 'Junior', true]]);
await p.waitForFunction(() => selo === 3 && document.querySelector('#n-prazo').textContent === '3'); await prazo([]); await p.waitForFunction(() => selo === 0 && document.querySelector('#n-prazo').hidden); await prazo([['sug-1', 0, 'Os dois']]);
await p.evaluate(() => { let s = null; const pm = { getSubscription: async () => s, subscribe: async (o) => (window.opc = o, s = { endpoint: 'https://web.push.apple.com/x', toJSON: () => ({ endpoint: 'https://web.push.apple.com/x', keys: { p256dh: 'P', auth: 'A' } }), unsubscribe: async () => { s = null; } }) };
  Object.defineProperty(navigator.serviceWorker, 'ready', { value: Promise.resolve({ pushManager: pm }) }); navigator.serviceWorker.getRegistration = async () => ({ pushManager: pm }); window.perm = 'default'; Object.defineProperty(Notification, 'permission', { get: () => perm }); Notification.requestPermission = async () => (perm = 'granted'); window.rpcs = []; });
await p.click('#abre-menu'); await p.waitForTimeout(300); await p.click('#avisos'); await foto('29-dlg-avisos'); await p.click('#av-sim'); await p.waitForSelector('#av-nao'); await p.waitForFunction(() => rpcs.length === 3);
assert.deepEqual(await p.evaluate(() => rpcs), [['avisos', { acao: 'chave' }], ['registra_aparelho', { p_endpoint: 'https://web.push.apple.com/x', p_p256dh: 'P', p_auth: 'A' }], ['avisos', { acao: 'teste', endpoint: 'https://web.push.apple.com/x' }]]); await foto('30-dlg-avisos-ligados');
await p.click('#av-nao'); await p.waitForSelector('#av-sim'); assert.equal(await p.evaluate(() => rpcs.at(-1)[0]), 'remove_aparelho'); await p.click('[data-fecha]'); await p.click('#barra [data-tab=tarefas]'); await linha('sug-1').click(); await foto('31-dlg-tarefa-prazo'); assert.match(await txt('dialog'), /Aviso para os dois/); await p.click('[data-fecha]');
assert.deepEqual(erros, []); console.log('tudo certo');
await nav.close(); srv.close();
