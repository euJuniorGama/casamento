import { SUPABASE_URL, SUPABASE_CHAVE } from './config.js';
// O GitHub Pages não permite cabeçalho contra moldura; então o app se recusa a abrir dentro de outro site.
if (window.top !== window.self) throw new Error('Abra o app direto no endereço dele.');
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_CHAVE);
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

/* ---------- opções ---------- */
const QUEM=['Os dois','Cintia','Junior'];
const FASE=['Pesquisando','Orçamento recebido','Contratado','Descartado'];
const TIPO=['Local','Cerimônia','Buffet','Bebidas','Decoração e flores','Fotografia','Vídeo','Música','Roupas','Beleza','Papelaria','Bolo e doces','Alianças','Transporte','Hospedagem','Lua de mel','Outro'];
const PEDIDO=['A pedir','Pedido feito','Aceitou','Não pode'];
const ETAPAS=['Definir o texto','Criar a arte','Aprovar a arte','Produzir','Entregar','Concluído'];
const ARTE={padrinhos:'Convite dos padrinhos',geral:'Convite dos convidados'};
const CONVITE=['A convidar','Convidado','Confirmado','Não vai'];
/* [título, meses antes do casamento, é decisão dos dois] */
const SUGESTOES=[
['Definir data e estilo da celebração',12,1],['Definir o teto de gastos',12,1],['Fazer a primeira lista de convidados',11,1],['Decidir como será a cerimônia e quem conduz',10,1],['Visitar e escolher o local',10,1],['Escolher padrinhos e madrinhas',9,1],
['Contratar buffet e bebidas',8,0],['Contratar fotografia e vídeo',8,0],['Contratar música',7,0],['Contratar decoração e flores',7,0],['Escolher a roupa da Cintia',7,0],['Reservar a data com os convidados que moram longe',6,0],['Verificar no cartório os documentos e prazos do casamento civil',6,0],
['Escolher a roupa do Junior',5,0],['Planejar a lua de mel',5,1],['Escolher as alianças',4,1],['Encomendar bolo e doces',4,0],['Fechar a arte dos convites',4,1],['Dar entrada no processo no cartório',3,0],['Enviar os convites',3,0],
['Escolher as músicas da cerimônia e da festa',2,1],['Fazer a prova de cabelo e maquiagem',2,0],['Cobrar as confirmações de presença',1,0],['Fazer a última prova das roupas',1,0],['Definir a ordem do dia com os fornecedores',1,1],['Passar o número final de convidados ao buffet',.5,0]];

/* ---------- estado ---------- */
const D={tarefas:[],fornecedores:[],convidados:[],artes:[]};
let cfg={},pode=false,aba='inicio',form=null;
const F={tarefas:'Todas',fornecedores:'Todos',convidados:'Todos'};
const TABS=['inicio','convidados','tarefas','fornecedores'];

/* ---------- datas e dinheiro ---------- */
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const hoje=()=>iso(new Date());
const dia=s=>{const p=String(s).split('-').map(Number);return new Date(p[0],p[1]-1,p[2])};
const valida=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'');
const dist=s=>Math.round((dia(s)-dia(hoje()))/864e5);
const curta=s=>valida(s)?dia(s).toLocaleDateString('pt-BR',{day:'numeric',month:'short',...(s.slice(0,4)!==hoje().slice(0,4)&&{year:'numeric'})}):'';
const longa=s=>dia(s).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
const n=v=>Number.isFinite(+v)?+v:0;
const rs=v=>n(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:n(v)%1?2:0,maximumFractionDigits:2});
const campo=v=>v?n(v).toLocaleString('pt-BR',{minimumFractionDigits:n(v)%1?2:0,maximumFractionDigits:2}):'';
/* aceita 12500 | 12.500 | 12.500,50 | 12500.50 ; null = inválido */
function lerValor(t){t=String(t).replace(/R\$|\s/g,'');if(!t)return 0;
  if(t.includes(','))t=t.replace(/\./g,'').replace(',','.');else if(/^\d{1,3}(\.\d{3})+$/.test(t))t=t.replace(/\./g,'');
  return /^\d+(\.\d{1,2})?$/.test(t)?+t:null}
/* tarefa sugerida sem prazo próprio acompanha a data do casamento */
function prazo(t){if(valida(t.prazo))return{d:t.prazo};
  if(!t.meses||!valida(cfg.data))return{};
  const c=dia(cfg.data),x=new Date(c);
  if(t.meses<1)x.setDate(x.getDate()-15);else{x.setDate(1);x.setMonth(x.getMonth()-t.meses);x.setDate(Math.min(c.getDate(),new Date(x.getFullYear(),x.getMonth()+1,0).getDate()))}
  const d=iso(x);return d<(t.criada||'')?{ja:1,d}:{d}}

/* ---------- gravação ---------- */
let tToast;
function toast(txt,acao,fn){const el=$('toast');el.textContent=txt;if(acao){const b=document.createElement('button');b.textContent=acao;b.onclick=()=>{el.hidden=true;fn()};el.append(b)}el.hidden=false;clearTimeout(tToast);tToast=setTimeout(()=>el.hidden=true,acao?8000:4000)}
const q=async p=>{const r=await p;if(r.error)throw r.error;return r.data};
const DATAS=['prazo','data'];               /* no banco, data vazia é null */
const paraBanco=o=>{const r={...o};DATAS.forEach(k=>{if(r[k]==='')r[k]=null});return r};
const doBanco=o=>{const r={...o};for(const k in r)if(r[k]===null)r[k]='';return r};
const vez={},fila={};
async function puxa(t){const v=vez[t]=(vez[t]||0)+1,l=(await q(db.from(t).select('*'))).map(doBanco);
  if(v!==vez[t])return;if(t==='config')cfg=l[0]||{};else D[t]=l;pinta()}
/* op: insert | update | delete. Uma escrita por vez em cada registro. */
function gravar(t,id,op,dados){
  if(!pode){toast('Sem conexão com os dados. Nada foi salvo.');return Promise.resolve(false)}
  const faz=async()=>{const tb=db.from(t);
    if(op==='update'&&!(await q(tb.update(paraBanco(dados)).eq('id',id).select('id'))).length)throw{sumiu:1};
    if(op==='insert')await q(tb.insert({...paraBanco(dados),id}));
    if(op==='delete')await q(tb.delete().eq('id',id))};
  const p=(fila[t+id]||Promise.resolve()).then(faz).then(()=>true,e=>{
    toast(e?.sumiu?'Este item foi apagado em outro aparelho.':'Não foi salvo. Confira a internet e tente de novo.');return false})
    .then(async ok=>{await puxa(t).catch(()=>{});return ok});
  fila[t+id]=p;return p}
const limpo=x=>{const{id,...r}=x;return r};
const novoId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
async function apagar(col,id){const x=D[col].find(i=>i.id===id);if(!x)return;const c=limpo(x);
  if(await gravar(col,id,'delete'))toast('Apagado.','Desfazer',()=>gravar(col,id,'insert',c))}

/* ---------- pedaços de tela ---------- */
const ordem=(a,b)=>{const p=prazo(a),q=prazo(b);return (p.d||'9999').localeCompare(q.d||'9999')||String(a.titulo).localeCompare(String(b.titulo),'pt-BR')};
function liTarefa(t){const p=prazo(t),k=p.d&&!p.ja?dist(p.d):null;
  const quando=t.feita?'':p.ja?'<span class="tarde">O quanto antes</span>':k===null?'':k<0?`<span class="tarde">Atrasada, era ${curta(p.d)}</span>`:k===0?'<span class="tarde">Hoje</span>':`<span>Até ${curta(p.d)}</span>`;
  return `<li class="it ${t.feita?'feita':''}"><button class="marca" role="checkbox" aria-checked="${!!t.feita}" aria-label="Concluir: ${esc(t.titulo)}" data-feita="${esc(t.id)}"><i></i></button>
  <button class="corpo" data-abre="tarefas/${esc(t.id)}"><span class="nome">${esc(t.titulo)}</span><span class="meta">${quando}<span>${esc(t.quem||'Os dois')}</span>${t.decisao&&!t.feita?'<span class="dec">Decidir juntos</span>':''}</span></button></li>`}
const pagos=f=>(f.pagamentos||[]).reduce((s,p)=>s+(p.pago?n(p.valor):0),0);
function contas(){const c=D.fornecedores.filter(f=>f.fase==='Contratado');
  const total=c.reduce((s,f)=>s+n(f.valor),0),pago=c.reduce((s,f)=>s+pagos(f),0);
  const abertos=c.flatMap(f=>(f.pagamentos||[]).map((p,i)=>({f,p,i}))).filter(x=>!x.p.pago).sort((a,b)=>(a.p.vence||'9999').localeCompare(b.p.vence||'9999'));
  return{total,pago,falta:Math.max(0,total-pago),teto:n(cfg.teto),abertos}}
const qtd=g=>Math.max(1,Math.round(n(g.pessoas))||1);
const soma=l=>l.reduce((s,g)=>s+qtd(g),0);
const pess=k=>k===1?'1 pessoa':k+' pessoas';
const vazio=(img,txt,bt='')=>`<div class="vazio"><img src="img/${img}.png" alt=""><p>${txt}</p>${bt}</div>`;
const chips=(id,ops)=>$(id).innerHTML=ops.map(([v,q])=>`<button data-filtro="${esc(v)}" aria-pressed="${F[aba]===v}">${esc(v)}${q===undefined?'':' ('+q+')'}</button>`).join('');

/* ---------- telas ---------- */
function vInicio(){
  const k=valida(cfg.data)?dist(cfg.data):null;
  $('contagem').innerHTML=k===null?'<p class="mudo" style="margin:16px 0 10px">A data ainda não foi definida aqui.</p><button class="pri" data-cfg>Definir a data</button>':
    `<div class="conta">${k>0?`<b>${k}</b><span>${k===1?'dia':'dias'} até o casamento</span>`:k===0?'<b>É hoje!</b>':'<b>Casados!</b>'}</div><p>${esc(longa(cfg.data))}${cfg.hora?`, às ${esc(cfg.hora)}${cfg.hora_certa?'':' (a&nbsp;confirmar)'}`:''}</p>${cfg.local?`<p>${esc(cfg.local)}</p>`:''}<button class="link" data-cfg>Editar data, horário e teto</button>`;
  const faltam=[[!valida(cfg.data),'Definir a data. Os prazos sugeridos se ajustam a ela.','<button class="sec" data-cfg>Definir</button>'],[!n(cfg.teto),'Combinar o teto de gastos.','<button class="sec" data-cfg>Definir</button>'],
    [!D.tarefas.length,'Montar a lista de tarefas a partir de uma sugestão.','<button class="sec" data-sugerir>Montar</button>'],[!D.convidados.length,'Colar os primeiros nomes da lista de convidados.','<button class="sec" data-colar>Colar</button>']].filter(x=>x[0]);
  $('comeco').innerHTML=pode&&faltam.length?`<div class="painel"><h2>Comecem por aqui</h2><ul class="comeco">${faltam.map(x=>`<li><span>${x[1]}</span>${x[2]}</li>`).join('')}</ul></div>`:'';
  const ab=D.tarefas.filter(t=>!t.feita).sort(ordem),nada=t=>`<li class="mudo" style="padding:10px 0 0 7px">${t}</li>`;
  $('h-passos').innerHTML=ab.filter(t=>!t.decisao).slice(0,5).map(liTarefa).join('')||nada('Nenhuma tarefa aberta.');
  $('h-decidir').innerHTML=ab.filter(t=>t.decisao).slice(0,5).map(liTarefa).join('')||nada('Nenhuma decisão pendente. Marque "decidir juntos" em uma tarefa para ela aparecer aqui.');
  const c=contas();
  $('h-dinheiro').innerHTML=`<b>${rs(c.total)}</b><span class="mudo">contratados${c.teto?` de ${rs(c.teto)}`:''}, ${rs(c.pago)} já pagos</span>`;
  $('h-pagar').innerHTML=c.abertos.slice(0,4).map(({f,p})=>`<li class="it"><button class="corpo" data-abre="fornecedores/${esc(f.id)}"><span class="nome">${esc(f.nome||f.tipo)}</span><span class="meta">${vence(p)}</span></button><span class="val">${rs(p.valor)}</span></li>`).join('');
  $('h-convites').innerHTML=Object.keys(ARTE).map(k=>{const a=D.artes.find(x=>x.id===k);if(!a)return'';const e=ETAPAS.indexOf(a.fase),q=D.convidados.filter(g=>k==='geral'||g.padrinho).length,fim=e===5;
    const pz=valida(a.prazo)&&!fim?(dist(a.prazo)<0?`<span class="tarde">Era para ${curta(a.prazo)}</span>`:`<span>Entregar até ${curta(a.prazo)}</span>`):'';
    return `<li class="it"><button class="corpo" data-abre="artes/${k}"><span class="nome">${ARTE[k]}</span><span class="passos" aria-hidden="true">${ETAPAS.slice(0,5).map((_,i)=>`<i class="${i<e?'foi':i===e?'agora':''}"></i>`).join('')}</span><span class="meta"><span class="${fim?'ok':'dec'}">${fim?'Concluído':'Agora: '+esc(a.fase.toLowerCase())}</span>${pz}<span>${q===1?'1 convite':q+' convites'}</span></span></button></li>`}).join('');
  const P=D.convidados.filter(g=>g.padrinho),pq=x=>P.filter(g=>g.pedido===x).length;
  $('h-padrinhos').innerHTML=P.length?`<b>${pq('Aceitou')} de ${P.length-pq('Não pode')}</b><span class="mudo">pedidos aceitos. ${pq('A pedir')} ainda a fazer.</span>`:'<b>0</b><span class="mudo">Marquem quem é padrinho ou madrinha na lista.</span>';
  const G=D.convidados,s=x=>soma(G.filter(g=>g.convite===x));
  $('h-gente').innerHTML=G.length?`<b>${s('Confirmado')} de ${soma(G)-s('Não vai')}</b><span class="mudo">confirmados. ${pess(s('A convidar'))} ainda sem convite.</span>`:'<b>0</b><span class="mudo">A lista ainda está vazia.</span>';
}
const vence=p=>!valida(p.vence)?'<span>Sem data</span>':dist(p.vence)<0?`<span class="tarde">Venceu ${curta(p.vence)}</span>`:dist(p.vence)===0?'<span class="tarde">Vence hoje</span>':`<span>Vence ${curta(p.vence)}</span>`;

function vTarefas(){
  const T=D.tarefas,ab=T.filter(t=>!t.feita),f=F.tarefas;
  chips('f-tarefas',[['Todas',ab.length],...QUEM.map(q=>[q,ab.filter(t=>(t.quem||'Os dois')===q).length]),['Decisões',ab.filter(t=>t.decisao).length]]);
  $('sugerir').hidden=SUGESTOES.every((_,i)=>T.some(t=>t.id==='sug-'+i));
  const ok=t=>f==='Todas'||(f==='Decisões'?t.decisao:(t.quem||'Os dois')===f);
  const gr=[['Atrasadas e urgentes',[]],['Próximos 30 dias',[]],['Mais para frente',[]],['Sem prazo',[]]];
  ab.filter(ok).sort(ordem).forEach(t=>{const p=prazo(t);gr[!p.d?3:p.ja||dist(p.d)<=0?0:dist(p.d)<=30?1:2][1].push(t)});
  const fe=T.filter(t=>t.feita&&ok(t)).sort((a,b)=>String(b.feita_em||'').localeCompare(String(a.feita_em||'')));
  if(fe.length)gr.push(['Concluídas',fe]);
  $('l-tarefas').innerHTML=gr.filter(g=>g[1].length).map(g=>`<p class="grupo">${g[0]}</p><ul>${g[1].map(liTarefa).join('')}</ul>`).join('')||
    (T.length?vazio('lirio','Nada neste filtro.'):vazio('pedra','Escrevam a primeira tarefa acima ou partam de uma lista sugerida, com prazos calculados pela data do casamento.'));
}
function vFornecedores(){
  const c=contas(),L=D.fornecedores,f=F.fornecedores,base=Math.max(c.teto,c.total)||1;
  $('resumo').innerHTML=`<div class="nums"><div><span class="mudo">Teto</span><b>${c.teto?rs(c.teto):'A definir'}</b></div><div><span class="mudo">Contratado</span><b>${rs(c.total)}</b></div><div><span class="mudo">Pago</span><b>${rs(c.pago)}</b></div><div><span class="mudo">Falta pagar</span><b>${rs(c.falta)}</b></div></div>
   <div class="barra" aria-hidden="true"><i style="width:${Math.min(100,c.pago/base*100)}%"></i><i style="width:${c.falta/base*100}%"></i></div>
   <div class="cab" style="margin:0"><span class="${c.teto&&c.total>c.teto?'tarde':'mudo'}">${!c.teto?'Definam um teto para saber quanto ainda cabe.':c.total>c.teto?`O contratado passou ${rs(c.total-c.teto)} do teto.`:`Ainda cabem ${rs(c.teto-c.total)}.`}</span><button class="link" data-cfg>${c.teto?'Editar teto':'Definir teto'}</button></div>`;
  chips('f-fornecedores',[['Todos',L.length],...FASE.map(x=>[x,L.filter(y=>y.fase===x).length])]);
  const v=L.filter(x=>f==='Todos'||x.fase===f).sort((a,b)=>FASE.indexOf(a.fase)-FASE.indexOf(b.fase)||String(a.tipo).localeCompare(String(b.tipo),'pt-BR')||n(a.valor)-n(b.valor));
  $('l-fornecedores').innerHTML=v.length?`<ul>${v.map(x=>{const pr=(x.pagamentos||[]).filter(p=>!p.pago).sort((a,b)=>(a.vence||'9999').localeCompare(b.vence||'9999'))[0];
    return `<li class="it"><button class="corpo" data-abre="fornecedores/${esc(x.id)}"><span class="nome">${esc(x.nome||x.tipo)}</span><span class="meta"><span>${esc(x.tipo)}</span><span class="${x.fase==='Contratado'?'ok':''}">${esc(x.fase)}</span>${x.contato?`<span>${esc(x.contato)}</span>`:''}${x.fase==='Contratado'&&pr?vence(pr):''}</span></button><span class="val">${x.valor?rs(x.valor):'Sem valor'}${pagos(x)?`<br><span class="mudo">${rs(pagos(x))} pagos</span>`:''}</span></li>`}).join('')}</ul>`:
    L.length?vazio('lirio','Nada neste filtro.'):vazio('cachoeira','Cadastrem cada opção que estiverem avaliando. Só o que for contratado entra na conta do teto.');
}
function vConvidados(){
  const G=D.convidados,f=F.convidados,b=$('busca').value.trim().toLowerCase(),s=x=>soma(G.filter(g=>g.convite===x));
  const P=G.filter(g=>g.padrinho),pq=x=>P.filter(g=>g.pedido===x).length,num=l=>`<div class="nums">${l.map(([a,b])=>`<div><span class="mudo">${a}</span><b>${b}</b></div>`).join('')}</div>`;
  $('gente').innerHTML=f==='Padrinhos'?num([['Convites',P.length],['Aceitaram',pq('Aceitou')],['Aguardando',pq('Pedido feito')],['A pedir',pq('A pedir')]]):`<div class="nums"><div><span class="mudo">Na lista</span><b>${soma(G)}</b></div><div><span class="mudo">Confirmados</span><b>${s('Confirmado')}</b></div><div><span class="mudo">Aguardando resposta</span><b>${s('Convidado')}</b></div><div><span class="mudo">Não vão</span><b>${s('Não vai')}</b></div></div>`;
  chips('f-convidados',[['Todos'],['Padrinhos',P.length],...CONVITE.map(x=>[x]),['Lado da Cintia'],['Lado do Junior']]);
  const v=G.filter(g=>(f==='Todos'||(f==='Padrinhos'&&g.padrinho)||g.convite===f||(f==='Lado da Cintia'&&g.lado==='Cintia')||(f==='Lado do Junior'&&g.lado==='Junior'))&&(!b||(g.nome+' '+(g.obs||'')).toLowerCase().includes(b))).sort((a,c)=>String(a.nome).localeCompare(String(c.nome),'pt-BR'));
  $('l-convidados').innerHTML=v.length?`<p class="mudo" style="margin-top:6px">${pess(soma(v))} em ${v.length===1?'1 convite':v.length+' convites'}</p><ul>${v.map(g=>`<li class="it"><button class="corpo" data-abre="convidados/${esc(g.id)}"><span class="nome">${esc(g.nome)}</span><span class="meta">${g.padrinho?`<span class="dec">Padrinhos: ${esc(g.pedido.toLowerCase())}</span>`:''}<span class="${g.convite==='Confirmado'?'ok':''}">${esc(g.convite)}</span>${qtd(g)>1?`<span>${pess(qtd(g))}</span>`:''}<span>${g.lado==='Cintia'?'Lado da Cintia':g.lado==='Junior'?'Lado do Junior':'Dos dois'}</span>${g.obs?`<span>${esc(g.obs)}</span>`:''}</span></button></li>`).join('')}</ul>`:
    f==='Padrinhos'&&!b?vazio('lirio','Nenhum padrinho ou madrinha ainda. Colem os nomes ou marquem alguém que já está na lista.'):G.length?vazio('lirio','Ninguém encontrado.'):vazio('lirio','Copiem os nomes do bloco de notas ou do WhatsApp, um por linha, e colem de uma vez.');
}
const V={inicio:vInicio,tarefas:vTarefas,fornecedores:vFornecedores,convidados:vConvidados};
let pend=0;
function pinta(){if(pend)return;pend=requestAnimationFrame(()=>{pend=0;
  const a=document.activeElement,ch=a&&['data-feita','data-abre','data-filtro'].find(x=>a.hasAttribute?.(x)),val=ch&&a.getAttribute(ch);
  V[aba]();if(ch)[...document.querySelectorAll(`#${aba} [${ch}]`)].find(x=>x.getAttribute(ch)===val)?.focus({preventScroll:true})})}
function vai(t,sobe=true){aba=TABS.includes(t)?t:'inicio';TABS.forEach(x=>$(x).hidden=x!==aba);
  document.querySelectorAll('nav button').forEach(b=>b.dataset.tab===aba?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  if(sobe)scrollTo(0,0);pinta()}
addEventListener('hashchange',()=>vai(location.hash.slice(1)));

/* ---------- formulários ---------- */
const op=(l,v)=>l.map(x=>`<option${x===v?' selected':''}>${esc(x)}</option>`).join('');
const pagLinha=(p={})=>`<div class="pag"><label>Valor<input name="p-valor" inputmode="decimal" value="${esc(p.txt??campo(p.valor))}"></label><label>Vencimento<input name="p-vence" type="date" value="${esc(p.vence)}"></label><label class="caixa"><input name="p-pago" type="checkbox"${p.pago?' checked':''}>Pago</label><button type="button" class="link" data-tira aria-label="Remover pagamento">Tirar</button></div>`;
const CAMPOS={
 tarefas:x=>`<label>Tarefa<input name="titulo" maxlength="200" value="${esc(x.titulo)}"></label><div class="dupla"><label>Quem cuida<select name="quem">${op(QUEM,x.quem||'Os dois')}</select></label><label>Prazo<input name="prazo" type="date" value="${esc(x.prazo)}"></label></div>${x.meses&&!x.prazo?`<p class="mudo">${valida(cfg.data)?`Prazo sugerido: ${curta(prazo(x).d)} (preencha só se quiser outro)`:'O prazo sugerido aparece quando a data do casamento for definida.'}</p>`:''}<label class="caixa"><input name="decisao" type="checkbox"${x.decisao?' checked':''}>Precisamos decidir juntos</label><label>Observações<textarea name="obs" maxlength="4000">${esc(x.obs)}</textarea></label>`,
 fornecedores:x=>`<label>Nome<input name="nome" maxlength="120" value="${esc(x.nome)}"></label><div class="dupla"><label>Tipo<select name="tipo">${op(TIPO,x.tipo||'Local')}</select></label><label>Situação<select name="fase">${op(FASE,x.fase||'Pesquisando')}</select></label><label>Valor total (R$)<input name="valor" inputmode="decimal" value="${esc(x.valorTxt??campo(x.valor))}"></label><label>Contato<input name="contato" maxlength="200" placeholder="Telefone ou Instagram" value="${esc(x.contato)}"></label></div><div><p style="font-size:15px;margin-bottom:6px">Pagamentos</p><div id="pags">${(x.pagamentos||[]).map(pagLinha).join('')}</div><button type="button" class="sec" data-mais>Adicionar pagamento</button></div><label>Observações<textarea name="obs" maxlength="4000">${esc(x.obs)}</textarea></label>`,
 convidados:x=>`<label>Nome<input name="nome" maxlength="160" placeholder="Pessoa, casal ou família" value="${esc(x.nome)}"></label><div class="dupla"><label>Quantas pessoas<input name="pessoas" type="number" min="1" max="50" value="${esc(x.pessoas??1)}"></label><label>Convite<select name="convite">${op(CONVITE,x.convite||'A convidar')}</select></label><label class="caixa"><input name="padrinho" type="checkbox"${x.padrinho?' checked':''}>É padrinho ou madrinha</label><label class="so-padrinho">Pedido<select name="pedido">${op(PEDIDO,x.pedido||'A pedir')}</select></label><label>De quem é<select name="lado">${op(QUEM,x.lado||'Os dois')}</select></label><label>Telefone<input name="fone" type="tel" maxlength="40" value="${esc(x.fone)}"></label></div><label>Observações<textarea name="obs" maxlength="2000" placeholder="Restrição alimentar, mora longe, precisa de hospedagem">${esc(x.obs)}</textarea></label>`,
 cfg:x=>`<div class="dupla"><label>Data do casamento<input name="data" type="date" value="${esc(x.data)}"></label><label>Horário<input name="hora" type="time" value="${esc(x.hora)}"></label></div><label class="caixa"><input name="hora_certa" type="checkbox"${x.hora_certa?' checked':''}>Horário confirmado</label><label>Local<input name="local" maxlength="160" value="${esc(x.local)}"></label><label>Teto de gastos (R$)<input name="teto" inputmode="decimal" value="${esc(x.tetoTxt??campo(x.teto))}"></label>`,
 artes:x=>`<label>Etapa atual<select name="fase">${op(ETAPAS,x.fase)}</select></label><label>Entregar até<input name="prazo" type="date" value="${esc(x.prazo)}"></label><label>Link da arte<input name="link" type="url" maxlength="500" placeholder="https://" value="${esc(x.link)}"></label>${/^https:\/\//.test(x.link||'')?`<a href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">Abrir a arte</a>`:''}<label>Texto e observações<textarea name="obs" maxlength="4000">${esc(x.obs)}</textarea></label>`,
 colar:x=>`<label>Um nome por linha<textarea name="nomes" style="min-height:200px">${esc(x.nomes)}</textarea></label><label>De quem são<select name="lado">${op(QUEM,x.lado||'Os dois')}</select></label><label class="caixa"><input name="padrinho" type="checkbox"${x.padrinho?' checked':''}>São padrinhos e madrinhas</label><p class="mudo">Cada linha entra como 1 pessoa, ainda a convidar. Nomes que já estão na lista são ignorados.</p>`
};
const TIT={tarefas:'tarefa',fornecedores:'fornecedor',convidados:'convidado'};
function abre(tipo,id,rasc){
  const x=rasc||(tipo==='cfg'?cfg:id?D[tipo].find(i=>i.id===id):{});if(!x)return;
  form={tipo,id,antes:null};
  const t=tipo==='cfg'?'O casamento':tipo==='artes'?ARTE[id]:tipo==='colar'?'Colar vários nomes':(id?'Editar ':'Novo ').replace('Novo ',tipo==='tarefas'?'Nova ':'Novo ')+TIT[tipo];
  $('form').innerHTML=`<h2 id="dlg-t">${t}</h2>${CAMPOS[tipo](x)}<p id="erro" role="alert"></p><div class="acoes">${id&&tipo!=='artes'?'<button type="button" class="link apagar" data-apagar>Apagar</button>':''}<button type="button" class="sec" data-fecha>Cancelar</button><button class="pri">Salvar</button></div>`;
  const orig=tipo==='cfg'?cfg:id?D[tipo].find(i=>i.id===id):null;form.antes=orig?JSON.parse(JSON.stringify(orig)):null;
  if(!$('dlg').open)$('dlg').showModal();
}
function cru(){ /* valores como digitados, também usados no rascunho */
  const o={};$('form').querySelectorAll('[name]:not([name^=p-])').forEach(e=>o[e.name]=e.type==='checkbox'?e.checked:e.value.trim());
  if(form.tipo==='fornecedores')o.pagamentos=[...$('form').querySelectorAll('.pag')].map(l=>{const g=k=>l.querySelector(`[name=p-${k}]`);return{txt:g('valor').value,vence:g('vence').value,pago:g('pago').checked}});
  return o}
async function salva(){
  const{tipo,id,antes}=form,o=cru(),erro=m=>{$('erro').textContent=m};erro('');
  if(tipo==='tarefas'&&!o.titulo)return erro('Escreva a tarefa.');
  if(tipo==='convidados'){if(!o.nome)return erro('Escreva o nome.');o.pessoas=Math.min(50,Math.max(1,Math.round(+o.pessoas)||1))}
  if(tipo==='artes'&&o.link&&!/^https:\/\//.test(o.link))return erro('O link precisa começar com https://');
  if(tipo==='cfg'){o.teto=lerValor(o.teto);if(o.teto===null)return erro('Confira o teto. Exemplo: 12.500,00')}
  if(tipo==='fornecedores'){if(!o.nome)return erro('Escreva o nome do fornecedor.');o.valor=lerValor(o.valor);if(o.valor===null)return erro('Confira o valor total. Exemplo: 12.500,00');
    o.pagamentos=o.pagamentos.map(p=>({valor:lerValor(p.txt),vence:p.vence,pago:p.pago}));if(o.pagamentos.some(p=>p.valor===null))return erro('Confira o valor dos pagamentos.');
    o.pagamentos=o.pagamentos.filter(p=>p.valor||p.vence);const s=o.pagamentos.reduce((a,p)=>a+p.valor,0);
    if(s>o.valor+.004)return erro(`Os pagamentos somam ${rs(s)}, mais que o valor total.`)}
  const bt=$('form').querySelector('.acoes .pri');bt.disabled=true;let ok=true;
  if(tipo==='colar'){
    const ja=new Set(D.convidados.map(g=>String(g.nome).toLowerCase())),nv=[];
    o.nomes.split('\n').map(l=>l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/,'').trim().slice(0,160)).forEach(l=>{if(l&&!ja.has(l.toLowerCase())){ja.add(l.toLowerCase());nv.push(l)}});
    if(!nv.length){bt.disabled=false;return erro('Nenhum nome novo para adicionar.')}
    let k=0;for(const nome of nv){bt.textContent=`Salvando ${k+1} de ${nv.length}`;if(!await gravar('convidados',novoId(),'insert',{nome,pessoas:1,convite:'A convidar',lado:o.lado,padrinho:o.padrinho,pedido:'A pedir',fone:'',obs:''})){ok=false;break}k++}
    if(ok)toast(k===1?'1 convite adicionado.':k+' convites adicionados.');else if(k)erro(`${k} de ${nv.length} foram salvos. Salve de novo para completar.`);
  }else if(tipo==='cfg'){ok=await gravar('config','casamento','update',o)}
  else if(id){const m={};for(const k in o)if(JSON.stringify(o[k])!==JSON.stringify(antes?.[k]))m[k]=o[k];if(Object.keys(m).length)ok=await gravar(tipo,id,'update',m)}
  else ok=await gravar(tipo,novoId(),'insert',tipo==='tarefas'?{...o,feita:false,criada:hoje()}:o);
  bt.disabled=false;bt.textContent='Salvar';if(ok)$('dlg').close();
}
async function sugere(){
  const nv=SUGESTOES.map((s,i)=>[s,'sug-'+i]).filter(([,id])=>!D.tarefas.some(t=>t.id===id));
  if(!pode)return toast('Ainda sem conexão com os dados.');
  try{await q(db.from('tarefas').upsert(nv.map(([[titulo,meses,dec],id])=>({id,titulo,meses,decisao:!!dec,quem:'Os dois',criada:hoje()})),{onConflict:'id',ignoreDuplicates:true}));await puxa('tarefas')}
  catch{return toast('Não consegui montar a lista. Tente de novo.')}
  toast(nv.length+' tarefas adicionadas. Apaguem o que não fizer sentido.');vai('tarefas')}

/* ---------- eventos ---------- */
document.addEventListener('click',async ev=>{
  const b=ev.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.tab){if(location.hash.slice(1)!==d.tab)location.hash=d.tab;vai(d.tab)}
  else if(d.abre){const[c,i]=d.abre.split('/');abre(c,i)}
  else if(d.novo)abre(d.novo,null,d.novo==='convidados'&&F.convidados==='Padrinhos'?{padrinho:true}:undefined);
  else if('padrinhos'in d){F.convidados='Padrinhos';location.hash='convidados';vai('convidados')}
  else if('cfg'in d)abre('cfg');
  else if('colar'in d||b.id==='colar')abre('colar',null,{padrinho:aba==='convidados'&&F.convidados==='Padrinhos'});
  else if('sugerir'in d||b.id==='sugerir'){b.disabled=true;await sugere();b.disabled=false}
  else if(d.feita){const t=D.tarefas.find(x=>x.id===d.feita);if(t){const m={feita:!t.feita,feita_em:t.feita?null:new Date().toISOString()};Object.assign(t,m);pinta();gravar('tarefas',t.id,'update',m)}}
  else if(d.filtro){F[aba]=d.filtro;pinta()}
  else if('fecha'in d)$('dlg').close();
  else if('mais'in d){$('pags').insertAdjacentHTML('beforeend',pagLinha());$('pags').lastElementChild.querySelector('input').focus()}
  else if('tira'in d)b.closest('.pag').remove();
  else if('apagar'in d){const{tipo,id}=form;$('dlg').close();apagar(tipo,id)}
});
$('form').addEventListener('submit',e=>{e.preventDefault();salva()});
$('dlg').addEventListener('close',()=>{form=null;$('form').innerHTML='';pinta()});
$('rapido').addEventListener('submit',async e=>{e.preventDefault();const i=$('r-tarefa'),titulo=i.value.trim();if(!titulo)return i.focus();
  i.value='';const quem=QUEM.includes(F.tarefas)?F.tarefas:'Os dois';
  if(!await gravar('tarefas',novoId(),'insert',{titulo,quem,prazo:'',decisao:F.tarefas==='Decisões',obs:'',feita:false,criada:hoje()})&&!i.value)i.value=titulo});
$('busca').addEventListener('input',pinta);

/* ---------- acesso ---------- */
const TX={entrar:['Entrar','Entre para organizar o casamento.'],novo:['Criar meu acesso','Use o código que você recebeu para criar seu acesso.'],senha:['Trocar senha','Use o código que você recebeu para escolher uma senha nova.']};
function telaEntrar(m='entrar',msg=''){
  $('app').hidden=true;const el=$('entrar');el.hidden=false;
  el.innerHTML=`<img src="img/simbolo.png" alt=""><h1>Cintia & Junior</h1><p>${TX[m][1]}</p><form id="f-entrar">
   ${m!=='entrar'?'<label>Código<input id="e-cod" required autocapitalize="characters" autocomplete="off"></label>':''}
   ${m==='novo'?'<label>Seu nome<input id="e-nome" required maxlength="40" autocomplete="given-name"></label>':''}
   ${m!=='senha'?'<label>E-mail<input id="e-email" type="email" required autocomplete="username"></label>':''}
   <label>${m==='entrar'?'Senha':'Senha, com 8 caracteres ou mais'}<input id="e-senha" type="password" required ${m==='entrar'?'autocomplete="current-password"':'minlength="8" autocomplete="new-password"'}></label>
   <p id="e-erro" class="tarde" role="alert">${esc(msg)}</p><button class="pri">${TX[m][0]}</button></form>
   ${m==='entrar'?'<button class="link" data-modo="novo">Tenho um código</button><button class="link" data-modo="senha">Esqueci a senha</button>':'<button class="link" data-modo="entrar">Já tenho acesso</button>'}`;
  el.querySelectorAll('[data-modo]').forEach(b=>b.onclick=()=>telaEntrar(b.dataset.modo));
  $('f-entrar').onsubmit=async e=>{e.preventDefault();const bt=e.target.querySelector('.pri'),senha=$('e-senha').value;let email=$('e-email')?.value.trim();
    bt.disabled=true;$('e-erro').textContent='';
    try{
      if(m!=='entrar'){const{data,error}=await db.functions.invoke('cadastro',{body:{codigo:$('e-cod').value,senha,...(m==='novo'?{nome:$('e-nome').value.trim(),email}:{})}});
        if(error){const c=await error.context?.json?.().catch(()=>null);throw{dito:c?.erro}}email=data.email}
      const{error}=await db.auth.signInWithPassword({email,password:senha});
      if(error)throw{dito:error.code==='invalid_credentials'?'E-mail ou senha não conferem.':''};
      await inicia()
    }catch(x){const p=$('e-erro');if(p)p.textContent=x?.dito||'Não consegui conectar. Confira a internet e tente de novo.';bt.disabled=false}}
}
async function codigo(){
  const m=await q(db.from('membros').select('*')).catch(()=>null);if(!m)return toast('Sem conexão. Tente de novo.');
  form={tipo:'codigo'};$('form').innerHTML=`<h2 id="dlg-t">Acesso ao app</h2><p>O app gera um código que vale 7 dias e só pode ser usado uma vez. Quem entra vê e edita tudo.</p>
   <div style="display:grid;gap:8px">${m.length<2?'<button type="button" class="pri" data-cod="">Dar acesso a outra pessoa</button>':''}${m.map(x=>`<button type="button" class="sec" data-cod="${esc(x.user_id)}">Nova senha para ${esc(x.nome)}</button>`).join('')}</div><div id="cod"></div><div class="acoes"><button type="button" class="sec" data-fecha>Fechar</button></div>`;
  $('form').querySelectorAll('[data-cod]').forEach(b=>b.onclick=async()=>{b.disabled=true;
    try{const c=(await q(db.rpc('criar_convite',b.dataset.cod?{para:b.dataset.cod}:{}))).match(/.{4}/g).join('-');
      $('cod').innerHTML=`<p class="codigo">${esc(c)}</p><p class="mudo">${b.dataset.cod?'Abra o app, toque em "Esqueci a senha" e use este código.':'A pessoa abre o app, toca em "Tenho um código" e cria o próprio acesso.'}</p>`}
    catch{toast('Não consegui gerar o código. Tente de novo.')}b.disabled=false});
  $('dlg').showModal()}
$('convidar').onclick=codigo;
$('sair').onclick=async()=>{await db.auth.signOut({scope:'local'});location.reload()};

/* ---------- início e dados ---------- */
function aviso(t){$('aviso').textContent=t;$('aviso').hidden=!t}
const TUDO=['config',...Object.keys(D)];
async function atualiza(){try{await Promise.all(TUDO.map(puxa));pode=true;aviso('')}catch{pode=false;aviso('Sem conexão. O que aparece pode estar desatualizado.')}pinta()}
let ligado=false;
function acompanha(){ /* mudanças feitas no outro aparelho chegam sozinhas */
  if(ligado)return;ligado=true;const c=db.channel('casamento');
  TUDO.forEach(t=>c.on('postgres_changes',{event:'*',schema:'public',table:t},()=>puxa(t).catch(()=>{})));c.subscribe();
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)atualiza()});
  addEventListener('online',atualiza);addEventListener('offline',()=>{pode=false;aviso('Sem conexão. O que aparece pode estar desatualizado.')})}
async function inicia(){
  const{data:{session}}=await db.auth.getSession();if(!session)return telaEntrar();
  let eu;try{eu=await q(db.from('membros').select('*').eq('user_id',session.user.id))}catch{}
  if(eu&&!eu.length){await db.auth.signOut({scope:'local'});return telaEntrar('entrar','Este login não tem acesso ao app.')}
  $('entrar').hidden=true;$('entrar').innerHTML='';$('app').hidden=false;$('eu').textContent=eu?'Você entrou como '+eu[0].nome:'';
  aviso('Carregando os dados de vocês…');vai(location.hash.slice(1),false);await atualiza();acompanha()}
db.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT'&&!$('app').hidden)setTimeout(()=>telaEntrar(),0)});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
inicia();
