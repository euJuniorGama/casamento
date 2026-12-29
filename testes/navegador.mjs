// Ponta a ponta com um Supabase falso em memória: node testes/navegador.mjs [pasta das fotos]
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import assert from 'node:assert';
const { chromium } = createRequire(process.env.NODE_PATH ? process.env.NODE_PATH + '/' : import.meta.url)('playwright');
const fotos = process.argv[2] || '/tmp/fotos'; await mkdir(fotos, { recursive: true });
const docs = new URL('../docs', import.meta.url).pathname;
const TIPO = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/json' };
const srv = createServer(async (r, w) => {
  let p = r.url.split('?')[0]; if (p === '/') p = '/index.html';
  try { const b = await readFile(join(docs, p)); w.setHeader('content-type', TIPO[extname(p)] || 'text/plain'); w.end(b); } catch { w.statusCode = 404; w.end(); }
}).listen(0);
const url = `http://localhost:${srv.address().port}/`;

const falso = () => {
  const T = window.T = { membros: [{ user_id: 'u1', nome: 'Junior' }], config: [{ id: 'casamento', data: null, local: '', teto: 0, hora: '', hora_certa: false }], tarefas: [], fornecedores: [], convidados: [], artes: ['padrinhos', 'geral'].map((id) => ({ id, fase: 'Definir o texto', prazo: null, link: '', obs: '' })) };
  const padrao = { tarefas: { prazo: null, meses: null, decisao: false, obs: '', feita: false, feita_em: null }, fornecedores: {}, convidados: { padrinho: false, pedido: 'A pedir', etiqueta: '', na_final: false } };
  window.falha = false; let sessao = null; const ouve = [];
  window.remoto = (t) => ouve.filter((o) => o[0] === t).forEach((o) => o[1]());
  const from = (t) => { let op = 'sel', d, f = null; const b = {
    select() { return b; }, insert(x) { op = 'ins'; d = x; return b; }, update(x) { op = 'upd'; d = x; return b; }, delete() { op = 'del'; return b; }, upsert(x) { op = 'ups'; d = x; return b; }, eq(k, v) { f = [k, v]; return b; },
    then(ok) { return new Promise((r) => setTimeout(r, 5)).then(() => {
      if (window.falha) return { error: { message: 'rede' } };
      const L = T[t], m = (x) => !f || x[f[0]] === f[1]; let r = L.filter(m);
      if (op === 'ins') L.push({ ...padrao[t], ...d }); if (op === 'upd') r.forEach((x) => Object.assign(x, d));
      if (op === 'del') T[t] = L.filter((x) => !m(x)); if (op === 'ups') d.forEach((x) => L.some((y) => y.id === x.id) || L.push({ ...padrao[t], ...x }));
      return { data: JSON.parse(JSON.stringify(r)), error: null }; }).then(ok); } }; return b; };
  window.supabase = { createClient: () => ({ from, rpc: async () => ({ data: 'ABCD1234EF56' }),
    functions: { invoke: async () => ({ data: { email: 'a@exemplo.com' } }) },
    channel() { const c = { on(_, o, fn) { ouve.push([o.table, fn]); return c; }, subscribe() {} }; return c; },
    auth: { getSession: async () => ({ data: { session: sessao } }), signOut: async () => { sessao = null; return {}; }, onAuthStateChange() {},
      signInWithPassword: async ({ password }) => password === 'errada12' ? { error: { code: 'invalid_credentials' } } : (sessao = { user: { id: 'u1' } }, { data: {} }) } }) };
};
const nav = await chromium.launch({ executablePath: process.env.CHROME || undefined });
const erros = [];
async function abrir(viewport) {
  const c = await nav.newContext({ viewport, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block', deviceScaleFactor: 1 });
  const p = await c.newPage(); p.on('pageerror', (e) => erros.push(e.message)); p.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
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
await p.click('[data-sugerir]'); await p.waitForFunction(() => T.tarefas.length === 26); await p.waitForSelector('#l-tarefas li');
assert.equal(await p.locator('#sugerir').isVisible(), false);
await p.fill('#r-tarefa', '<img src=x onerror=alert(1)>'); await p.press('#r-tarefa', 'Enter'); await p.waitForFunction(() => T.tarefas.length === 27);
assert.equal(await p.locator('#l-tarefas img').count(), 0);
await p.locator('[data-feita=sug-0]').click(); await p.waitForFunction(() => T.tarefas.find((t) => t.id === 'sug-0').feita); await p.waitForSelector('text=Concluídas');
await p.locator('#l-tarefas [data-abre="tarefas/sug-6"]').click(); await foto('03-dlg-tarefa'); await p.fill('[name=prazo]', await em(3)); await p.selectOption('[name=quem]', 'Cintia'); await p.click('dialog .pri');
await p.waitForFunction(() => T.tarefas.find((t) => t.id === 'sug-6').quem === 'Cintia'); await foto('04-tarefas'); await larga(p);

// fornecedor com pagamentos
await p.click('#abre-menu'); await p.waitForTimeout(300); await foto('14-dlg-menu'); await p.click('#menu [data-tab=orcamentos]'); assert.equal(await p.evaluate(() => document.querySelector('#menu').inert), true); await p.click('#mais'); await p.waitForTimeout(300); await foto('15-dlg-mais'); await p.click('dialog [data-novo=fornecedores]'); await p.fill('[name=nome]', 'Fornecedor de teste'); await p.selectOption('[name=fase]', 'Contratado'); await p.fill('[name=valor]', '12.500,50');
await p.click('[data-mais]'); await p.fill('[name=p-valor]', '20000'); await p.check('[name=p-pago]'); await p.click('dialog .pri'); assert.match(await txt('#erro'), /somam/);
await p.fill('[name=p-valor]', '2.500,50'); await p.click('[data-mais]'); await p.locator('[name=p-valor]').nth(1).fill('10000'); await p.locator('[name=p-vence]').nth(1).fill(await em(10)); await foto('05-dlg-fornecedor'); await p.click('dialog .pri');
await p.waitForSelector('#l-orcamentos li');
// aprovar: exige valor, pergunta pelos concorrentes e alimenta o financeiro
const orc = async (nome, tipo, valor) => { await p.click('#orcamentos .primeiro'); await p.fill('[name=nome]', nome); await p.selectOption('[name=tipo]', tipo); await p.fill('[name=valor]', valor); await p.click('dialog .pri'); await p.waitForSelector(`#l-orcamentos >> text=${nome}`); };
await orc('Buffet A Teste', 'Buffet', '9.000'); await orc('Buffet B Teste', 'Buffet', '8.000'); await orc('Buffet C Teste', 'Buffet', '');
assert.equal(await p.locator('text=Menor valor').count(), 1); await foto('17-orcamentos'); await larga(p);
const bt = (acao, nome) => p.locator('.orc', { hasText: nome }).locator(`[data-${acao}]`);
await bt('aprova', 'Buffet C').click(); assert.match(await txt('#erro'), /Informe o valor/); await p.click('[data-fecha]');
await bt('recusa', 'Buffet C').click(); await p.waitForFunction(() => T.fornecedores.some((x) => x.fase === 'Descartado')); await p.click('text=Desfazer'); await p.waitForFunction(() => !T.fornecedores.some((x) => x.fase === 'Descartado')); await p.waitForTimeout(60);
await bt('aprova', 'Buffet B').click(); await p.waitForSelector('#recusa-resto'); await p.waitForTimeout(300); await foto('18-dlg-aprovado'); await p.click('#recusa-resto'); await p.waitForFunction(() => T.fornecedores.filter((x) => x.fase === 'Descartado').length === 2 && !document.querySelector('#dlg').open);
await p.click('#abre-menu'); await p.waitForTimeout(300); await p.click('#menu [data-tab=financeiro]'); await p.waitForTimeout(300); await foto('19-financeiro'); await larga(p);
assert.match(await txt('tfoot'), /20\.500,50/); assert.doesNotMatch(await txt('#planilha'), /Buffet A/); assert.match(await txt('#planilha'), /Sem parcela lançada/);
const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#baixar')]); const csv = await readFile(await dl.path(), 'utf8'); assert.match(csv, /"Total";"";"20500,50";"2500,50";"18000,00"/); assert.match(csv, /"A pagar"/);
await p.click('[data-paga]'); await p.waitForFunction(() => T.fornecedores.some((x) => (x.pagamentos || []).filter((y) => y.pago).length === 2)); await p.click('text=Desfazer'); await p.waitForFunction(() => !T.fornecedores.some((x) => (x.pagamentos || []).filter((y) => y.pago).length === 2)); await p.waitForTimeout(60);
await p.evaluate(() => { T.fornecedores = T.fornecedores.filter((x) => x.tipo !== 'Buffet'); remoto('fornecedores'); }); await p.waitForFunction(() => !document.querySelector('#planilha').innerText.includes('Buffet'));
const r = await txt('#resumo'); assert.match(r, /12\.500,50/); assert.match(r, /2\.500,50/); assert.match(r, /10\.000/); assert.match(r, /27\.499,50/); await foto('06-fornecedores'); await larga(p);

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
assert.deepEqual(erros, []); console.log('tudo certo');
await nav.close(); srv.close();
