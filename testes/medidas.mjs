// Mede todas as telas e formulários em várias larguras, com textos longos: nada pode passar da tela nem cobrir outro campo.
// No WebKit a página roda num quadro, que dá a largura exata.
// Chromium: node testes/medidas.mjs [pasta]   WebKit (motor do Safari): MOTOR=webkit com WebKitWebDriver e DISPLAY
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { extname, join } from 'node:path';
import { falso } from './falso.mjs';
const webkit = process.env.MOTOR === 'webkit', pasta = process.argv[2] || '/tmp/medidas'; await mkdir(pasta, { recursive: true });
const larguras = (process.env.LARGURAS || '320,360,375,390,430,768,1024').split(',').map(Number);
const docs = new URL('../docs', import.meta.url).pathname, M = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/json' };
const srv = createServer(async (r, w) => { let p = r.url.split('?')[0]; if (p === '/') p = '/index.html'; if (p === '/quadro') { w.setHeader('content-type', 'text/html'); return w.end(`<!DOCTYPE html><body style="margin:0"><iframe src="/" style="border:0;display:block;height:800px;width:${r.url.split('?')[1]}px"></iframe>`); }
  if (p === '/sw.js') { w.statusCode = 404; return w.end(); }
  try { const b = p === '/vendor/supabase.js' ? `(${falso})()` : p === '/app.js' ? (await readFile(join(docs, p), 'utf8')).replace(/^if \(window\.top.*$/m, '') : await readFile(join(docs, p)); w.setHeader('content-type', M[extname(p)] || 'text/plain'); w.end(b); } catch { w.statusCode = 404; w.end(); } }).listen(0);
const url = `http://localhost:${srv.address().port}/`;

/* roda dentro da página */
const prepara = async () => {
  const dorme = (ms) => new Promise((r) => setTimeout(r, ms)), $ = (s) => document.querySelector(s);
  for (let i = 0; i < 100 && !$('#e-email'); i++) await dorme(30);
  const est = document.createElement('style'); est.textContent = '*{animation:none!important;transition:none!important}'; document.head.append(est);
  $('#e-email').value = 'a@exemplo.com'; $('#e-senha').value = 'certa1234'; $('#f-entrar .pri').click();
  for (let i = 0; i < 100 && $('#app').hidden; i++) await dorme(30);
  const longo = 'Maria Aparecida dos Santos Albuquerque de Vasconcelos e família', grude = 'fornecedorcomnomeenormesemespaconenhum@exemplolongodemais.com.br', d = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  T.config[0] = { id: 'casamento', data: d(305), hora: '16:00', hora_certa: false, local: longo + ', ' + grude, teto: 1234567.89 };
  T.tarefas = [{ id: 't1', titulo: 'Contratar buffet e bebidas', quem: 'Os dois', prazo: d(-3), meses: 8, decisao: true, obs: longo, feita: false, criada: d(0) }, { id: 't2', titulo: 'Contratar ' + grude, quem: 'Cintia', prazo: null, meses: 5, decisao: true, obs: '', feita: false, criada: d(0) }, { id: 't3', titulo: longo, quem: 'Junior', prazo: d(200), meses: null, decisao: true, obs: '', feita: true, criada: d(0) }, { id: 't4', titulo: 'Contratar música', quem: 'Os dois', prazo: null, meses: 7, decisao: false, obs: '', feita: false, criada: d(0) }];
  const f = (id, nome, gasto, fase, valor, pagamentos = []) => ({ id, nome, gasto, fase, valor, contato: grude, pagamentos, obs: longo + ' ' + grude });
  T.gastos = [['x1', longo, 'Gastronomia', 't1'], ['x2', grude, 'Audiovisual e entretenimento', 't1'], ['x3', 'Local', 'Local', 't2'], ['x4', 'Reserva', 'Outros e reserva', '']].map(([id, nome, item, tarefa], ordem) => ({ id, nome, item, tarefa, ordem }));
  T.fornecedores = [f('f1', longo, 'x1', 'Orçamento recebido', 234567.89), f('f2', grude, 'x1', 'Pesquisando', 0), f('f3', grude, 'x2', 'Contratado', 123456.78, [{ valor: 23456.78, vence: d(-5), pago: false }, { valor: 100000, vence: d(40), pago: true }]), f('f4', longo, 'x3', 'Contratado', 987654.32), f('f5', 'X', 'x1', 'Descartado', 1)];
  const c = (id, nome, m) => ({ id, nome, pessoas: 12, convite: 'A convidar', lado: 'Os dois', padrinho: true, pedido: 'Pedido feito', etiqueta: '', na_final: false, fone: '', obs: '', ...m });
  T.convidados = [c('c1', longo), c('c2', grude, { etiqueta: 'Não acontece sem', na_final: true, convite: 'Convidado' }), c('c3', 'Ana', { etiqueta: 'Vai ser legal ter lá', na_final: true, convite: 'Confirmado', padrinho: false })];
  T.artes.forEach((a) => { a.prazo = d(-2); a.fase = 'Aprovar a arte'; a.link = 'https://exemplo.com/' + 'a'.repeat(90); a.obs = longo; });
  Object.keys(T).forEach((t) => remoto(t)); await dorme(200);
  window.mede = (onde) => {
    const L = innerWidth, e = [], q = $('#dlg').open ? $('#dlg') : null, nome = (x) => (x.id ? '#' + x.id : x.name ? `[${x.name}]` : x.tagName.toLowerCase() + '.' + x.className) + ' "' + (x.innerText || x.placeholder || '').slice(0, 20) + '"';
    const larg = document.documentElement.scrollWidth; if (larg > L) e.push(`página com ${larg}px`);
    if (q && q.scrollWidth > q.clientWidth) e.push(`folha desliza ${q.scrollWidth}>${q.clientWidth}`);
    const raiz = q || document.body, rola = (x) => x.closest('.filtros,.folha,#menu'), ve = (x) => x.checkVisibility?.({ visibilityProperty: true }) !== false && x.getClientRects().length;
    const lim = q ? q.getBoundingClientRect() : { left: 0, right: L };
    const caixas = [...raiz.querySelectorAll('*')].filter((x) => ve(x) && !rola(x) && !x.closest('svg,option,#toast'));
    for (const x of caixas) { const r = x.getBoundingClientRect(); if (r.width && (r.right > lim.right + 1 || r.left < lim.left - 1)) e.push(`${nome(x)} sai da tela (${Math.round(r.left)} a ${Math.round(r.right)})`);
      const p = x.parentElement.getBoundingClientRect(); if (x.matches('input,select,textarea') && r.right > p.right + 1) e.push(`${nome(x)} passa do espaço dele`);
      if (x.matches('button,.selo,.etq,b,label,.nome,.val') && x.scrollWidth > x.clientWidth + 2 && x.clientWidth && getComputedStyle(x).display !== 'inline') e.push(`${nome(x)} com conteúdo cortado ${x.scrollWidth}>${x.clientWidth}`);
      if (x.matches('input,select,textarea') && parseFloat(getComputedStyle(x).fontSize) < 16) e.push(`${nome(x)} com letra menor que 16px dá zoom no iPhone`);
      if (x.matches('input[type=date],input[type=time]') && getComputedStyle(x).webkitAppearance !== 'none') e.push(`${nome(x)} com largura própria do iPhone`); }
    const ctl = caixas.filter((x) => x.matches('input,select,textarea,button,summary') && !x.closest('#barra,#topo'));
    ctl.forEach((a, i) => { const r = a.getBoundingClientRect(); ctl.slice(i + 1).forEach((b) => { if (a.contains(b) || b.contains(a)) return; const s = b.getBoundingClientRect(), w = Math.min(r.right, s.right) - Math.max(r.left, s.left), h = Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top); if (w > 1 && h > 1) e.push(`${nome(a)} sobre ${nome(b)}`); }); });
    return [...new Set(e)].map((x) => `${onde}: ${x}`); };
};
const CENAS = [
  ...['inicio', 'convidados', 'padrinhos', 'convites', 'tarefas', 'orcamentos', 'financeiro'].map((t) => [t, t]), ['lista final', 'convidados', '[data-lista=final]'],
  ['mais', 'inicio', '#mais'], ['casamento', 'inicio', '#menu [data-cfg]'], ['acesso', 'inicio', '#convidar'], ['instalar', 'inicio', '#instalar'], ['avisos', 'inicio', '#avisos'],
  ['nova tarefa', 'tarefas', '#mais', '#dlg [data-novo=tarefas]'], ['tarefa', 'tarefas', '#l-tarefas [data-abre="tarefas/t1"]', '[data-det]'], ['tarefa outro', 'tarefas', '#l-tarefas [data-abre="tarefas/t2"]', '[data-det]'], ['tarefa simples', 'tarefas', '#l-tarefas [data-abre="tarefas/t4"]'], ['tarefa feita', 'tarefas', '#l-tarefas [data-abre="tarefas/t3"]'],
  ['novo orçamento', 'orcamentos', '#orcamentos .primeiro', 'dialog summary', '[data-mais]'], ['orçamento', 'orcamentos', '#l-orcamentos [data-abre="fornecedores/f3"]'], ['orçamento longo', 'orcamentos', '#l-orcamentos [data-abre="fornecedores/f1"]'], ['aprovar', 'orcamentos', '#l-orcamentos [data-aprova=f1]'],
  ['convidado', 'convidados', '#l-convidados [data-abre="convidados/c2"]'], ['etiqueta', 'convidados', '[data-etq=c1]'], ['colar', 'convidados', '#mais', '#dlg [data-colar]'], ['padrinho', 'padrinhos', '#mais', '#dlg [data-novo=padrinhos]'], ['gasto', 'financeiro', '[data-abre="gastos/x2"]', 'dialog summary'], ['gasto longo', 'financeiro', '[data-abre="gastos/x1"]', '[data-det]'], ['gasto novo', 'financeiro', '[data-novo=gastos]'], ['porcentagens', 'financeiro', '[data-divide]'], ['arte', 'convites', '[data-abre="artes/geral"]']];
const cena = async ([nome, aba, ...cliques]) => { const dorme = (ms) => new Promise((r) => setTimeout(r, ms)), d = document.querySelector('#dlg');
  if (d.open) { d.close(); await dorme(60); if (d.open) d.close(); await dorme(40); } window.scrollTo(0, 0); location.hash = aba; await dorme(90); document.querySelector('[data-lista=ampla]').click(); await dorme(40);
  for (const c of cliques) { const b = document.querySelector(c); if (!b) return [`${nome}: não achei ${c}`]; b.click(); await dorme(100); } return mede(nome); };

let abre, fim;
if (webkit) {
  const porta = 4700 + Math.floor(Math.random() * 200), dr = spawn('WebKitWebDriver', ['--port=' + porta], { stdio: 'ignore' }), base = `http://127.0.0.1:${porta}`;
  const rq = async (m, c, b) => { const r = await (await fetch(base + c, { method: m, body: b ? JSON.stringify(b) : undefined })).json(); if (r.value?.error) throw new Error(r.value.message || r.value.error); return r.value; };
  await new Promise((r) => setTimeout(r, 1000)); const s = '/session/' + (await rq('POST', '/session', { capabilities: { alwaysMatch: { 'webkitgtk:browserOptions': { binary: '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/MiniBrowser', args: ['--automation'] } } } })).sessionId;
  const ex = (f, a) => rq('POST', s + '/execute/async', { script: `const f=arguments[arguments.length-1];(${f})(arguments[0]).then(f,e=>f(['ERRO '+e]))`, args: [a ?? null] });
  abre = async (l) => { await rq('POST', s + '/window/rect', { width: Math.max(l, 480), height: 900 }); await rq('POST', s + '/frame', { id: null }); await rq('POST', s + '/url', { url: url + 'quadro?' + l }); await rq('POST', s + '/frame', { id: 0 }); return { ex, foto: async (n) => writeFile(n, Buffer.from(await rq('GET', s + '/screenshot'), 'base64')), fecha: async () => {} }; };
  fim = async () => { await rq('DELETE', s).catch(() => {}); dr.kill(); };
} else {
  const { chromium } = createRequire(process.env.NODE_PATH ? process.env.NODE_PATH + '/' : import.meta.url)('playwright'), nav = await chromium.launch({ executablePath: process.env.CHROME || undefined });
  abre = async (l) => { const p = await nav.newPage({ viewport: { width: l, height: 844 }, locale: 'pt-BR' }); await p.goto(url); return { ex: (f, a) => p.evaluate(f, a), foto: (n) => p.screenshot({ path: n }), fecha: () => p.close() }; };
  fim = () => nav.close();
}
const roda = async (l) => { const p = await abre(l); await p.ex(prepara); const real = await p.ex(async () => innerWidth), e = [];
  for (const c of CENAS) { e.push(...await p.ex(cena, c)); if (process.env.FOTOS) await p.foto(`${pasta}/${webkit ? 'wk' : 'cr'}-${l}-${c[0].replace(/\s/g, '_')}.png`); }
  await p.fecha(); return [l, real, e]; };
let ruim = 0; const res = []; if (webkit) for (const l of larguras) res.push(await roda(l)); else res.push(...await Promise.all(larguras.map(roda)));
for (const [l, real, e] of res) { console.log(`${l}px (janela ${real}): ${e.length ? e.length + ' problemas' : 'ok'}`); e.forEach((x) => console.log('  ' + x)); ruim += e.length; }
await fim(); srv.close(); process.exit(ruim ? 1 : 0);
