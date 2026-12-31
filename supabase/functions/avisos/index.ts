// Avisos de prazo das tarefas (Web Push).
// Sem verificação de JWT no portão: o cron entra com o segredo do banco e as pessoas entram com o login, conferido aqui.
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";
import { chave, daPessoa, dias, etapa, hojeSP, mensagem, type Tarefa } from "./regras.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const responder = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), { status, headers: { ...cors, "Content-Type": "application/json" } });
const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const q = async <T>(p: PromiseLike<{ data: T; error: unknown }>) => { const r = await p; if (r.error) throw r.error; return r.data; };

type Chaves = { publica: string; privada: string; segredo: string };
type Aparelho = { endpoint: string; user_id: string; p256dh: string; auth: string };

async function chaves(): Promise<Chaves> {
  let c = await q(db.from("avisos_chaves").select("*").single());
  if (!c.publica) {
    const v = webpush.generateVAPIDKeys();
    await q(db.from("avisos_chaves").update({ publica: v.publicKey, privada: v.privateKey }).eq("id", 1).is("publica", null));
    c = await q(db.from("avisos_chaves").select("*").single());
  }
  return c;
}

async function envia(a: Aparelho, c: Chaves, dados: unknown) {
  try {
    const r = webpush.generateRequestDetails({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(dados), {
      vapidDetails: { subject: "https://casamento.gamajunior.com", publicKey: c.publica, privateKey: c.privada }, TTL: 43200, urgency: "high",
    });
    const h = { ...r.headers } as Record<string, string>; delete h["Content-Length"];
    const x = await fetch(r.endpoint, { method: "POST", headers: h, body: new Uint8Array(r.body!), signal: AbortSignal.timeout(8000) });
    const motivo = x.ok ? "" : (await x.text()).slice(0, 200);
    if (x.status === 404 || x.status === 410) await db.from("aparelhos").delete().eq("endpoint", a.endpoint);
    if (!x.ok) console.error("push recusado", x.status, motivo);
    return { status: x.status, motivo };
  } catch (e) { console.error("push falhou", String(e)); return { status: 0, motivo: String(e).slice(0, 200) }; }
}
const ok = (r: { status: number }) => r.status >= 200 && r.status < 300;
const abertas = () => q(db.from("tarefas").select("id,titulo,quem,prazo,feita").eq("feita", false).not("prazo", "is", null)) as Promise<Tarefa[]>;

async function diario(c: Chaves, ensaio: boolean) {
  const hoje = hojeSP(), [tarefas, membros, aparelhos, enviados] = await Promise.all([
    abertas(), q(db.from("membros").select("user_id,papel")), q(db.from("aparelhos").select("*")), q(db.from("avisos_enviados").select("user_id,tarefa,prazo,etapa")),
  ]);
  const res = [];
  for (const m of membros!) {
    const meus = (aparelhos as Aparelho[]).filter((a) => a.user_id === m.user_id), todas = daPessoa(tarefas, m.papel, hoje);
    const ja = new Set(enviados!.filter((e) => e.user_id === m.user_id).map((e) => `${e.tarefa}|${e.prazo}|${e.etapa}`));
    const novas = todas.filter((t) => !ja.has(chave(t, hoje)));
    let entregues = 0;
    if (!ensaio && novas.length && meus.length) {
      const r = await Promise.all(meus.map((a) => envia(a, c, { ...mensagem(novas, hoje), n: todas.length })));
      entregues = r.filter(ok).length;
      if (entregues) await q(db.from("avisos_enviados").upsert(novas.map((t) => ({ user_id: m.user_id, tarefa: t.id, prazo: t.prazo, etapa: etapa(dias(t.prazo!, hoje)) })), { ignoreDuplicates: true }));
    }
    res.push({ papel: m.papel, aparelhos: meus.length, no_icone: todas.length, avisar: novas.length, entregues });
  }
  return { hoje, res };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return responder({ erro: "Método inválido" }, 405);
  try {
    const corpo = await req.json().catch(() => ({})), segredo = req.headers.get("x-segredo");
    if (segredo) {
      const c = await chaves();
      if (segredo !== c.segredo) return responder({ erro: "Sem acesso" }, 403);
      if (corpo.acao === "sonda") return responder(await envia(corpo.aparelho, c, { titulo: "Sonda", corpo: "", n: 0 })); // testa as chaves num endereço fictício
      return responder(await diario(c, corpo.acao !== "diario"));
    }
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
    const { data: { user } } = await db.auth.getUser(token);
    const eu = user && await q(db.from("membros").select("user_id,papel").eq("user_id", user.id).maybeSingle());
    if (!eu) return responder({ erro: "Sem acesso" }, 403);
    const c = await chaves();
    if (corpo.acao === "chave") return responder({ chave: c.publica });
    if (corpo.acao === "teste") {
      const a = await q(db.from("aparelhos").select("*").eq("user_id", eu.user_id).eq("endpoint", String(corpo.endpoint ?? "")).maybeSingle());
      if (!a) return responder({ erro: "Este aparelho não está ligado aos avisos." }, 404);
      const n = daPessoa(await abertas(), eu.papel, hojeSP()).length;
      const r = await envia(a, c, { titulo: "Avisos ligados", corpo: n ? `Você tem ${n === 1 ? "1 tarefa" : n + " tarefas"} com prazo perto ou vencido.` : "Os prazos das tarefas vão chegar por aqui.", n });
      return ok(r) ? responder({ ok: true }) : responder({ erro: "O aviso não saiu. Tente de novo." }, 502);
    }
    return responder({ erro: "Pedido inválido" }, 400);
  } catch (e) { console.error(e); return responder({ erro: "Não consegui agora. Tente de novo." }, 500); }
});
