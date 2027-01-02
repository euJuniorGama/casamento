// Supabase falso em memória, usado pelos dois testes
export const falso = () => {
  const T = window.T = { membros: [{ user_id: 'u1', nome: 'Noivo', papel: 'Junior' }], config: [{ id: 'casamento', data: null, local: '', teto: 0, hora: '', hora_certa: false }], tarefas: [], fornecedores: [], convidados: [], artes: ['padrinhos', 'geral'].map((id) => ({ id, fase: 'Definir o texto', prazo: null, link: '', obs: '' })) };
  const padrao = { tarefas: { prazo: null, meses: null, decisao: false, obs: '', feita: false, feita_em: null }, fornecedores: { tarefa: '', item: '' }, convidados: { padrinho: false, pedido: 'A pedir', etiqueta: '', na_final: false } };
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
  window.supabase = { createClient: () => ({ from, rpc: async (f, a) => { (window.rpcs ||= []).push([f, a]); return { data: 'ABCD1234EF56', error: null }; },
    functions: { invoke: async (f, o) => ({ data: f === 'avisos' ? (window.rpcs.push([f, o.body]), o.body.acao === 'chave' ? { chave: 'BAEC' } : { ok: true }) : { email: 'a@exemplo.com' } }) },
    channel() { const c = { on(_, o, fn) { ouve.push([o.table, fn]); return c; }, subscribe() {} }; return c; },
    auth: { getSession: async () => ({ data: { session: sessao } }), signOut: async () => { sessao = null; return {}; }, onAuthStateChange() {},
      signInWithPassword: async ({ password }) => password === 'errada12' ? { error: { code: 'invalid_credentials' } } : (sessao = { user: { id: 'u1' } }, { data: {} }) } }) };
};
