import { SUPABASE_URL, SUPABASE_CHAVE } from './config.js';
// O GitHub Pages não permite cabeçalho contra moldura; então o app se recusa a abrir dentro de outro site.
if (window.top !== window.self) throw new Error('Abra o app direto no endereço dele.');
const db=window.supabase.createClient(SUPABASE_URL,SUPABASE_CHAVE);
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');

/* ---------- opções ---------- */
const QUEM=['Os dois','Cintia','Junior'];
const FASE=['Orçamento recebido','Contratado','Descartado','Pesquisando']; /* valores guardados no banco */
const FN={'Orçamento recebido':'Em análise','Contratado':'Aprovado','Descartado':'Não aprovado','Pesquisando':'Sem proposta'};
/* divisão do teto enviada pelo Junior: [item, %]. As porcentagens podem mudar em config.divisao */
const ITENS=[['Local',10],['Gastronomia',18],['Decoração',15],['Bebidas',8.5],['Sobremesas e lembranças',7],['Cerimônia',4],['Foto e vídeo',10],['Audiovisual e entretenimento',8],['Papelaria',1.5],['Noivos',8],['Assessoria e cerimonial',5],['Outros e reserva',5]];
/* etiquetas de prioridade: para juntar ou renomear, basta mudar aqui e ajustar os registros */
const ETIQ=[['Indispensável','e1'],['Não acontece sem','e2'],['Vai ser legal ter lá','e3']],SEM='Sem etiqueta';
const PEDIDO=['A pedir','Pedido feito','Aceitou','Não pode'];
const ETAPAS=['Definir o texto','Criar a arte','Aprovar a arte','Produzir','Entregar','Concluído'];
const ARTE={padrinhos:'Convite dos padrinhos',geral:'Convite dos convidados'};
const CONVITE=['A convidar','Convidado','Confirmado','Não vai'];
/* [título, meses antes do casamento, é decisão dos dois] */
const SUGESTOES=[
['Definir data e estilo da celebração',12,1],['Definir o teto de gastos',12,1],['Fazer a primeira lista de convidados',11,1],['Decidir como será a cerimônia e quem conduz',10,1],['Visitar e escolher o local',10,1],['Escolher padrinhos e madrinhas',9,1],
['Contratar buffet e bebidas',8,0],['Contratar fotografia e vídeo',8,0],['Contratar música',7,0],['Contratar decoração e flores',7,0],['Escolher a roupa da Cintia',7,0],['Reservar a data com os convidados que moram longe',6,0],['Verificar no cartório os documentos e prazos do casamento civil',6,0],
['Escolher a roupa do Junior',5,0],['Planejar a lua de mel',5,1],['Escolher as alianças',4,1],['Encomendar bolo e doces',4,0],['Fechar a arte dos convites',4,1],['Dar entrada no processo no cartório',3,0],['Enviar os convites',3,0],
['Escolher as músicas da cerimônia e da festa',2,1],['Fazer a prova de cabelo e maquiagem',2,0],['Cobrar as confirmações de presença',1,0],['Fazer a última prova das roupas',1,0],['Definir a ordem do dia com os fornecedores',1,1],['Passar o número final de convidados ao buffet',.5,0],
['Contratar mobiliário e louças, se o local não tiver',6,0],['Encomendar as lembranças',3,0],['Contratar som e iluminação',6,0],['Encomendar os convites dos padrinhos',7,0],['Encomendar cardápio e placas',2,0],['Contratar assessoria e cerimonial',9,0],['Contratar transporte',3,0]];

/* ---------- estado ---------- */
const D={tarefas:[],gastos:[],fornecedores:[],convidados:[],artes:[]};
let eu=null; /* quem entrou: {user_id,nome,papel} */
let cfg={},pode=false,aba='inicio',form=null;
const F={tarefas:'Todas',orcamentos:'Todos',convidados:'Todos',padrinhos:'Todos'};
let lista='ampla'; /* convidados: lista ampla ou lista final */
const TABS=['inicio','convidados','padrinhos','convites','tarefas','orcamentos','financeiro'];
const TITULO={inicio:'Cintia & Junior',convidados:'Convidados',padrinhos:'Padrinhos',convites:'Convites',tarefas:'Tarefas',orcamentos:'Orçamentos',financeiro:'Financeiro'};
const ic=k=>`<svg class="ic" aria-hidden="true"><use href="#i-${k}"/></svg>`;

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
function toast(txt,acao,fn){const el=$('toast');($('dlg').open?$('dlg'):document.body).append(el);el.textContent=txt;if(acao){const b=document.createElement('button');b.textContent=acao;b.onclick=()=>{el.hidden=true;fn()};el.append(b)}el.hidden=false;clearTimeout(tToast);tToast=setTimeout(()=>el.hidden=true,acao?8000:4000)}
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
/* Gasto: o elo entre Financeiro e Tarefas. Mora num item da divisão, aponta para uma tarefa e reúne os orçamentos. */
const porOrdem=(a,b)=>n(a.ordem)-n(b.ordem)||String(a.nome).localeCompare(String(b.nome),'pt-BR');
const itemG=g=>ITENS.some(i=>i[0]===g?.item)?g.item:ITENS.at(-1)[0];
const gastoDe=f=>D.gastos.find(g=>g.id===f.gasto);
const itemDe=f=>itemG(gastoDe(f));
const gastosDa=t=>D.gastos.filter(g=>g.tarefa===t.id).sort(porOrdem);
const tarefaDo=g=>g?.tarefa?D.tarefas.find(t=>t.id===g.tarefa):undefined;
const orcDo=g=>D.fornecedores.filter(f=>f.gasto===g.id).sort(ordOrc);
const aprovadosDo=g=>orcDo(g).filter(f=>f.fase==='Contratado');
/* outros orçamentos do mesmo gasto */
const rivais=x=>x.gasto?D.fornecedores.filter(y=>y.id!==x.id&&y.gasto===x.gasto):[];
/* todos os gastos da tarefa já têm orçamento aprovado */
function pronta(t){const g=gastosDa(t);return g.length>0&&g.every(x=>aprovadosDo(x).length)}
function estado(g){const l=orcDo(g),k=l.filter(x=>x.fase!=='Descartado').length;return aprovadosDo(g).length?'Aprovado':k?(k===1?'1 orçamento':k+' orçamentos'):tarefaDo(g)?'A orçar':'Reserva'}
function selOrc(t){const g=gastosDa(t);if(t.feita||!g.length)return'';const q=g.reduce((s,x)=>s+orcDo(x).length,0);
  return pronta(t)?'<span class="ok">Aprovado</span>':q?`<span class="ok">${q===1?'1 orçamento':q+' orçamentos'}</span>`:'<span class="ok">A orçar</span>'}
function liTarefa(t){const p=prazo(t),k=p.d&&!p.ja?dist(p.d):null;
  const quando=t.feita?'':p.ja?'<span class="tarde">O quanto antes</span>':k===null?'':k<0?`<span class="tarde">Atrasada, era ${curta(p.d)}</span>`:k===0?'<span class="tarde">Hoje</span>':`<span>Até ${curta(p.d)}</span>`;
  return `<li class="it ${t.feita?'feita':''}"><button class="marca" role="checkbox" aria-checked="${!!t.feita}" aria-label="Concluir: ${esc(t.titulo)}" data-feita="${esc(t.id)}"><i></i></button>
  <button class="corpo" data-abre="tarefas/${esc(t.id)}"><span class="nome">${esc(t.titulo)}</span><span class="meta">${quando}<span>${esc(t.quem||'Os dois')}</span>${t.decisao&&!t.feita?'<span class="dec">Decidir juntos</span>':''}${selOrc(t)}</span></button></li>`}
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
  $('contagem').innerHTML=k===null?'<p>A data ainda não foi definida.</p><button class="sec" data-cfg>Definir a data</button>':
    `<div class="conta">${k>0?`<b>${k}</b><span>${k===1?'dia':'dias'} até o casamento</span>`:k===0?'<b>É hoje!</b>':'<b>Casados!</b>'}</div><p>${esc(longa(cfg.data))}${cfg.hora?`, às ${esc(cfg.hora)}${cfg.hora_certa?'':' (a&nbsp;confirmar)'}`:''}</p>${cfg.local?`<p>${esc(cfg.local)}</p>`:''}`;
  const faltam=[[!valida(cfg.data),'Definir a data. Os prazos sugeridos se ajustam a ela.','<button class="sec" data-cfg>Definir</button>'],[!n(cfg.teto),'Combinar o teto de gastos.','<button class="sec" data-cfg>Definir</button>'],
    [!D.tarefas.length,'Montar a lista de tarefas a partir de uma sugestão.','<button class="sec" data-sugerir>Montar</button>'],[!D.convidados.length,'Colar os primeiros nomes da lista de convidados.','<button class="sec" data-colar>Colar</button>']].filter(x=>x[0]);
  $('comeco').innerHTML=pode&&faltam.length?`<h2>Comecem por aqui</h2><ul class="cartao comeco">${faltam.map(x=>`<li><span>${x[1]}</span>${x[2]}</li>`).join('')}</ul>`:'';
  const ab=D.tarefas.filter(t=>!t.feita).sort(ordem),nada=t=>`<li class="mudo nada">${t}</li>`;
  $('h-passos').innerHTML=ab.filter(t=>!t.decisao).slice(0,5).map(liTarefa).join('')||nada('Nenhuma tarefa aberta.');
  $('h-decidir').innerHTML=ab.filter(t=>t.decisao).slice(0,5).map(liTarefa).join('')||nada('Nenhuma decisão pendente. Marque "decidir juntos" em uma tarefa para ela aparecer aqui.');
  const c=contas();
  $('h-pagar').innerHTML=c.abertos.slice(0,4).map(({f,p})=>`<li class="it"><button class="corpo" data-abre="fornecedores/${esc(f.id)}"><span class="nome">${esc(f.nome)}</span><span class="meta">${vence(p)}</span></button><span class="val">${rs(p.valor)}</span></li>`).join('');
  $('b-pagar').hidden=!c.abertos.length;
  const G=D.convidados,P=G.filter(g=>g.padrinho),sm=x=>soma(G.filter(g=>g.convite===x)),pq=x=>P.filter(g=>g.pedido===x).length;
  const et=k=>D.artes.find(a=>a.id===k)?.fase||'';
  const az=[['convidados','Convidados',soma(G),G.length?soma(G.filter(g=>g.na_final))+' na lista final':'Lista vazia'],
    ['padrinhos','Padrinhos',P.length,P.length?pq('Aceitou')+(pq('Aceitou')===1?' aceitou':' aceitaram'):'Ninguém marcado'],
    ['convites','Convites',Object.keys(ARTE).filter(k=>et(k)==='Concluído').length+' de 2','Padrinhos: '+et('padrinhos').toLowerCase()],
    ['financeiro','Aprovado',rs(Math.round(c.total)),c.teto?'de '+rs(c.teto):'Teto a definir']];
  $('h-azulejos').innerHTML=az.map(([t,n,v,d])=>`<button data-tab="${t}" class="az-${t}">${ic(t)}<span>${n}</span><b>${v}</b><small>${esc(d)}</small></button>`).join('');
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
  $('l-tarefas').innerHTML=gr.filter(g=>g[1].length).map(g=>`<p class="grupo">${g[0]}</p><ul class="cartao">${g[1].map(liTarefa).join('')}</ul>`).join('')||
    (T.length?vazio('lirio','Nada neste filtro.'):vazio('pedra','Escrevam a primeira tarefa acima ou partam de uma lista sugerida, com prazos calculados pela data do casamento.'));
}
const mudaFase=(id,fase)=>gravar('fornecedores',id,'update',{fase});
const ordOrc=(a,b)=>FASE.indexOf(a.fase)-FASE.indexOf(b.fase)||(n(a.valor)||1e12)-(n(b.valor)||1e12);
function liOrc(x){const vivo=y=>y.fase!=='Descartado'&&n(y.valor)>0,o=rivais(x).filter(vivo);
  return `<li class="orc"><div class="it"><button type="button" class="corpo" data-abre="fornecedores/${esc(x.id)}"><span class="nome">${esc(x.nome)}</span><span class="meta">${x.contato?`<span>${esc(x.contato)}</span>`:''}${o.length&&vivo(x)&&o.every(y=>n(y.valor)>=n(x.valor))?'<span class="ok">Menor valor</span>':''}</span>${x.obs?`<span class="desc">${esc(x.obs)}</span>`:''}</button><span class="val"><b>${n(x.valor)?rs(x.valor):'Sem valor'}</b><span class="selo ${x.fase==='Contratado'?'ok':x.fase==='Descartado'?'tarde':''}">${FN[x.fase]}</span></span></div>${x.fase==='Orçamento recebido'||x.fase==='Pesquisando'?`<div class="decide"><button type="button" class="sec" data-recusa="${esc(x.id)}">Não aprovar</button><button type="button" class="pri" data-aprova="${esc(x.id)}">Aprovar</button></div>`:''}</li>`}
/* espaço de orçamentos: o mesmo dentro da tarefa (um ou mais gastos) e dentro do gasto */
const aqui=()=>form.tipo==='gastos'?D.gastos.filter(g=>g.id===form.id):gastosDa({id:form.id});
const linhas=g=>{const l=orcDo(g);return l.length?`<ul class="cartao">${l.map(liOrc).join('')}</ul>`:''};
function listaOrc(){const gs=aqui(),soGasto=form.tipo==='gastos',t=soGasto?tarefaDo(gs[0]):D.tarefas.find(x=>x.id===form.id);if(!gs.length)return'';
  const fim=t&&!t.feita&&pronta(t)?`<div class="conclui"><p>${soGasto?`A tarefa "${esc(t.titulo)}" pode ser concluída.`:'Tudo aprovado. A tarefa pode ser concluída.'}</p><button type="button" class="sec" data-conclui="${esc(t.id)}">Concluir tarefa</button></div>`:'';
  if(!soGasto)return gs.map(g=>`<button type="button" class="elo" data-abre="gastos/${esc(g.id)}"><span><b>${esc(g.nome)}</b><small>${esc(itemG(g))}</small></span><span class="selo ${aprovadosDo(g).length?'ok':''}">${estado(g)}</span></button>${linhas(g)}`).join('')+fim;
  const g=gs[0],pg=aprovadosDo(g).flatMap(f=>(f.pagamentos||[]).map((p,i)=>({f,p,i}))),solto=aprovadosDo(g).filter(f=>semParcela(f)>.004);
  return (t?`<button type="button" class="elo" data-abre="tarefas/${esc(t.id)}"><span><small>Tarefa</small><b>${esc(t.titulo)}</b></span><span class="selo ${t.feita?'ok':''}">${t.feita?'Concluída':prazo(t).ja?'O quanto antes':prazo(t).d?'Até '+curta(prazo(t).d):'Sem prazo'}</span></button>`:'<p class="mudo">Sem tarefa ligada: é só uma reserva.</p>')+(linhas(g)||'<p class="mudo">Nenhum orçamento ainda.</p>')+
   (pg.length?`<h3>Pagamentos</h3><ul class="cartao">${pg.map(({f,p,i})=>`<li class="it">${p.pago?'<span class="marca" aria-hidden="true"></span>':`<button type="button" class="marca" role="checkbox" aria-checked="false" aria-label="Marcar como pago: ${esc(f.nome)}, ${rs(p.valor)}" data-paga="${esc(f.id)}/${i}"><i></i></button>`}<span class="corpo"><span class="nome">${rs(p.valor)}</span><span class="meta">${p.pago?'<span class="ok">Pago</span>':vence(p)}</span></span></li>`).join('')}</ul>`:'')+
   solto.map(f=>`<button type="button" class="link" data-abre="fornecedores/${esc(f.id)}">Lançar pagamentos de ${esc(f.nome)}: faltam ${rs(semParcela(f))}</button>`).join('')+fim}
function blocoOrc(){const gs=aqui();
  if(!gs.length)return'<div><button type="button" class="link" data-gasto>Esta tarefa tem um custo</button></div>';
  return `<section class="orcs" aria-label="Orçamentos"><h3>Orçamentos</h3><div id="orc-lista">${listaOrc()}</div><div class="novo-orc"><div class="dupla"><label>Fornecedor<input id="o-nome" maxlength="120" autocomplete="off"></label><label>Valor (R$)<input id="o-valor" inputmode="decimal" autocomplete="off"></label></div>${gs.length>1?`<label>Gasto<select id="o-gasto">${gs.map(g=>`<option value="${esc(g.id)}">${esc(g.nome)}</option>`).join('')}</select></label>`:''}<div id="o-det" hidden><label>Detalhes do orçamento<textarea id="o-obs" maxlength="4000" placeholder="O que está incluso, condições, prazo"></textarea></label></div><p id="o-erro" role="alert"></p><p id="o-ok" role="status"></p><div class="decide"><button type="button" class="sec" data-det aria-expanded="false" aria-controls="o-det">Detalhes</button><button type="button" class="pri" data-lanca>Inserir</button></div></div></section>`}
const oCampos=['o-nome','o-valor','o-obs'];
async function lanca(){const bt=$('form').querySelector('[data-lanca]'),f=form;if(!bt||bt.disabled)return false;
  const [nome,vt,obs]=oCampos.map(i=>$(i).value.trim()),valor=lerValor(vt),erro=(m,i)=>{$('o-ok').textContent='';$('o-erro').textContent=m;$(i).focus();return false};$('o-erro').textContent='';
  if(!nome)return erro('Escreva o nome do fornecedor.','o-nome');if(valor===null)return erro('Confira o valor. Exemplo: 12.500,00','o-valor');
  const gasto=$('o-gasto')?.value||aqui()[0]?.id;if(!D.gastos.some(g=>g.id===gasto)){toast('Este gasto foi apagado em outro aparelho.');return false}
  bt.disabled=true;$('toast').hidden=true;const ok=await gravar('fornecedores',novoId(),'insert',{nome,gasto,fase:FASE[0],valor,contato:'',pagamentos:[],obs});
  if(form!==f)return ok;bt.disabled=false;
  if(ok){oCampos.forEach(i=>$(i).value='');detalhes(false);$('o-ok').textContent=nome+' entrou aqui e na aba Orçamentos.'}return ok}
function detalhes(ab){$('o-det').hidden=!ab;$('form').querySelector('[data-det]').setAttribute('aria-expanded',ab)}
/* sair da tarefa ou do gasto para outra folha guarda o que foi digitado; ao fechar, a folha volta */
function sai(){if(!['tarefas','gastos'].includes(form?.tipo)||!form.id)return null;const o=cru(),dif={};for(const k in o)if(o[k]!==(form.antes?.[k]??''))dif[k]=o[k];
  return{tipo:form.tipo,id:form.id,volta:form.volta,dif,novo:$('o-nome')&&{v:oCampos.map(i=>$(i).value),gasto:$('o-gasto')?.value,det:!$('o-det').hidden}}}
function volta(v){const x=D[v.tipo].find(i=>i.id===v.id);if(!x)return v.volta&&volta(v.volta);abre(v.tipo,v.id,{...x,...v.dif});form.volta=v.volta;
  if($('form').querySelector('details')&&Object.keys(v.dif).length)$('form').querySelector('details').open=true;
  if(v.novo&&$('o-nome')){oCampos.forEach((i,k)=>$(i).value=v.novo.v[k]);if($('o-gasto')&&v.novo.gasto)$('o-gasto').value=v.novo.gasto;detalhes(v.novo.det)}}
/* tocar em um leva ao outro; se veio de lá, apenas volta */
function salta(tipo,id,rasc){const v=sai(),w=form?.volta;
  if(v&&w&&w.tipo===tipo&&w.id===id&&!Object.keys(v.dif).length&&!v.novo?.v.some(x=>x.trim()))return $('dlg').close();
  abre(tipo,id,rasc);if(form&&v)form.volta=v}
const semVerbo=t=>{const s=String(t).replace(/^(contratar|encomendar|comprar|alugar|escolher|fechar)\s+((o|a|os|as)\s+)?/i,'');return s.charAt(0).toUpperCase()+s.slice(1)};
async function conclui(id){let dif={};
  if(form?.tipo==='tarefas'){if($('o-nome')&&oCampos.some(i=>$(i).value.trim())&&!await lanca())return;dif=sai()?.dif||{};if(dif.titulo==='')return $('erro').textContent='Escreva a tarefa.'}
  if(await gravar('tarefas',id,'update',{...dif,feita:true,feita_em:new Date().toISOString()})){$('dlg').close();toast('Tarefa concluída.','Desfazer',()=>gravar('tarefas',id,'update',{feita:false,feita_em:null}))}}
function vOrcamentos(){
  const L=D.fornecedores,f=F.orcamentos,q=x=>L.filter(y=>y.fase===x).length;
  chips('f-orcamentos',[['Todos',L.length],...FASE.map(x=>[FN[x],q(x)])]);
  const v=L.filter(x=>f==='Todos'||FN[x.fase]===f),gr=[...new Set(v.map(x=>gastoDe(x)?.id||''))].map(id=>D.gastos.find(g=>g.id===id)).sort((a,b)=>!a?1:!b?-1:porOrdem(a,b));
  $('l-orcamentos').innerHTML=gr.map(g=>`<p class="grupo">${g?esc(g.nome)+(itemG(g)===g.nome?'':', em '+esc(itemG(g))):'Sem gasto definido'}</p><ul class="cartao">${v.filter(x=>gastoDe(x)===g).sort(ordOrc).map(liOrc).join('')}</ul>`).join('')||
    (L.length?vazio('lirio','Nada neste filtro.'):vazio('cachoeira','Lancem cada orçamento que receberem. Ao aprovar um, o valor desconta do item dele no Financeiro.','<button class="pri" data-novo="fornecedores">Lançar orçamento</button>'));
}
async function aprova(id){const x=D.fornecedores.find(i=>i.id===id);if(!x)return;
  if(!n(x.valor)){const v=sai();abre('fornecedores',id);if(v)form.volta=v;$('erro').textContent='Informe o valor antes de aprovar.';return}
  const antes=x.fase,nome=x.nome,gasto=gastoDe(x);if(!await mudaFase(id,'Contratado'))return;
  const o=rivais(D.fornecedores.find(i=>i.id===id)||x).filter(i=>i.fase==='Orçamento recebido'||i.fase==='Pesquisando'),v=sai();
  /* dentro da tarefa a sugestão de concluir já aparece; fora dela, pergunta. Nunca conclui sozinho. */
  const onde=cabe(D.fornecedores.find(i=>i.id===id)||x),t=!v&&tarefaDo(gasto),pergunta=()=>{if(!t||t.feita||!pronta(t))return false;
    folha('Orçamento aprovado',`<p>${esc(nome)} já está no Financeiro.${esc(onde)} A tarefa "${esc(t.titulo)}" pode ser concluída.</p><button type="button" class="pri" data-conclui="${esc(t.id)}">Concluir tarefa</button>`);$('form').querySelector('[data-fecha]').textContent='Ainda não';return true};
  if(!o.length){if(!pergunta())toast(nome+' aprovado.'+onde,'Desfazer',()=>mudaFase(id,antes));return}
  folha('Orçamento aprovado',`<p>${esc(nome)} já está no Financeiro.${esc(onde)} ${o.length===1?'Há mais 1 orçamento':'Há mais '+o.length+' orçamentos'} de ${esc(gasto.nome.toLowerCase())} em aberto. ${o.length===1?'Marcar como não aprovado?':'Marcar todos como não aprovados?'}</p><ul class="cartao">${o.map(i=>`<li class="it"><span class="corpo">${esc(i.nome)}</span><span class="val">${n(i.valor)?rs(i.valor):'Sem valor'}</span></li>`).join('')}</ul><button type="button" class="pri" id="recusa-resto">Marcar como não ${o.length===1?'aprovado':'aprovados'}</button>`);
  form.volta=v;$('form').querySelector('[data-fecha]').textContent='Deixar em aberto';
  $('recusa-resto').onclick=async e=>{e.target.disabled=true;for(const i of o)if(!await mudaFase(i.id,'Descartado')){e.target.disabled=false;return}if(!pergunta())$('dlg').close()}}
async function recusa(id){const x=D.fornecedores.find(i=>i.id===id);if(!x)return;const antes=x.fase;
  if(await mudaFase(id,'Descartado'))toast(x.nome+' não aprovado.','Desfazer',()=>mudaFase(id,antes))}

/* ---------- divisão do orçamento ---------- */
const fatia=i=>n((cfg.divisao||{})[i[0]]??i[1]);
const pct=v=>n(v).toLocaleString('pt-BR',{maximumFractionDigits:2})+'%';
function conta1(i){const l=D.fornecedores.filter(f=>itemDe(f)===i[0]),ap=l.filter(f=>f.fase==='Contratado').reduce((t,f)=>t+n(f.valor),0),prev=Math.round(n(cfg.teto)*fatia(i))/100;
  return{ap,prev,sobra:prev-ap}}
/* frase para o momento da aprovação */
function cabe(f){const i=ITENS.find(x=>x[0]===itemDe(f)),c=conta1(i);
  return ` Entrou em ${i[0]}${!n(cfg.teto)?'':c.sobra<-.004?`, que passou ${rs(-c.sobra)} do previsto`:`, que ainda tem ${rs(c.sobra)}`}.`}
function liGasto(g){const a=aprovadosDo(g),v=a.reduce((s,f)=>s+n(f.valor),0),pg=a.reduce((s,f)=>s+pagos(f),0),pr=a.flatMap(f=>f.pagamentos||[]).filter(p=>!p.pago&&valida(p.vence)).sort((x,y)=>x.vence.localeCompare(y.vence))[0];
  return `<li class="it"><button class="corpo" data-abre="gastos/${esc(g.id)}"><span class="nome">${esc(g.nome)}</span>${a.length?`<span class="meta"><span>${a.map(f=>esc(f.nome)).join(', ')}</span>${pg>=v-.004?'<span class="ok">Pago</span>':(pg?`<span>Pago ${rs(pg)}</span>`:'')+(pr?vence(pr):'')}</span>`:''}</button><span class="val">${a.length?`<b>${rs(v)}</b>`:''}${a.length?`<span class="selo ok">${estado(g)}</span>`:`<button class="selo orca" data-orca="${esc(g.id)}" aria-label="Lançar orçamento de ${esc(g.nome)}">${estado(g)}</button>`}</span></li>`}
function vDivisao(){const teto=n(cfg.teto);
  $('divisao').innerHTML=`<div class="cab"><button class="link" data-novo="gastos">Adicionar gasto</button><button class="link" data-divide>Editar porcentagens</button></div>${teto?'':'<div class="cartao chama"><p>Definam o teto de gastos para ver quanto cabe em cada item.</p><button class="pri" data-cfg>Definir teto</button></div>'}${ITENS.map(i=>{const c=conta1(i),p=c.prev?c.ap/c.prev*100:0,mais=teto&&c.sobra<-.004,gs=D.gastos.filter(g=>itemG(g)===i[0]).sort(porOrdem);
    return `<section class="cartao fatia"><div class="l1"><h3>${i[0]}</h3><b>${teto?rs(c.prev):pct(fatia(i))}</b></div><div class="barra" aria-hidden="true"><i class="${mais?'alem':''}" style="width:${Math.min(100,p)}%"></i></div><p class="l1 mudo"><span>${teto?pct(fatia(i)):''}${c.ap?(teto?', ':'')+'aprovado '+rs(c.ap):''}</span>${teto?`<span class="${mais?'tarde':''}">${mais?'Passou '+rs(-c.sobra):c.ap?'Resta '+rs(c.sobra):''}</span>`:''}</p>${gs.length?`<ul>${gs.map(liGasto).join('')}</ul>`:''}</section>`}).join('')}`}
function editaDivisao(){folha('Porcentagens',`<div class="fatias">${ITENS.map((i,k)=>`<label><span>${i[0]}</span><input data-pct="${k}" inputmode="decimal" aria-label="${i[0]}, em porcentagem" value="${pct(fatia(i)).slice(0,-1)}"></label>`).join('')}</div><p id="pct-soma" role="status"></p><p id="erro" role="alert"></p>`);
  const ins=[...$('form').querySelectorAll('[data-pct]')],le=()=>ins.map(x=>lerValor(x.value)),soma=()=>{const v=le(),t=Math.round(v.reduce((a,b)=>a+n(b),0)*100)/100,bom=!v.includes(null)&&t===100;
    $('pct-soma').textContent=v.includes(null)?'Confira os números. Exemplo: 8,5':bom?'Soma: 100%':`Soma: ${pct(t)}. ${t<100?'Faltam '+pct(100-t):'Sobram '+pct(t-100)}.`;$('pct-soma').className=bom?'ok':'tarde';return bom};
  ins.forEach(x=>x.oninput=()=>{$('erro').textContent='';soma()});soma();
  const b=document.createElement('button');b.type='button';b.className='pri';b.id='pct-salva';b.textContent='Salvar';$('form').querySelector('.acoes').append(b);$('form').querySelector('[data-fecha]').textContent='Cancelar';
  b.onclick=async()=>{if(!soma())return $('erro').textContent='A soma precisa dar 100%.';const v=le();b.disabled=true;
    if(await gravar('config','casamento','update',{divisao:Object.fromEntries(ITENS.map((i,k)=>[i[0],v[k]]))}))$('dlg').close();else b.disabled=false}}

/* ---------- financeiro ---------- */
const semParcela=x=>Math.max(0,n(x.valor)-(x.pagamentos||[]).reduce((t,p)=>t+n(p.valor),0));
function vFinanceiro(){
  const c=contas(),base=Math.max(c.teto,c.total)||1;
  $('resumo').innerHTML=`<div class="nums dois">${nums([['Teto',c.teto?rs(c.teto):'A definir'],['Aprovado',rs(c.total)],['Pago',rs(c.pago)],['Falta pagar',rs(c.falta)]])}</div>
   <div class="barra" aria-hidden="true"><i style="width:${Math.min(100,c.pago/base*100)}%"></i><i style="width:${c.falta/base*100}%"></i></div>
   <div class="cab"><span class="${c.teto&&c.total>c.teto?'tarde':'mudo'}">${!c.teto?'Definam um teto para saber quanto ainda cabe.':c.total>c.teto?`O aprovado passou ${rs(c.total-c.teto)} do teto.`:`Ainda cabem ${rs(c.teto-c.total)}.`}</span><button class="link" data-cfg>${c.teto?'Editar teto':'Definir teto'}</button></div>`;
  vDivisao()}
async function paga(ref){const[id,i]=ref.split('/'),igual=JSON.stringify(D.fornecedores.find(x=>x.id===id)?.pagamentos?.[i]);
  try{await puxa('fornecedores')}catch{return toast('Sem conexão. Nada foi salvo.')}
  const x=D.fornecedores.find(y=>y.id===id),l=x&&JSON.parse(JSON.stringify(x.pagamentos||[]));
  if(!l||JSON.stringify(l[i])!==igual)return toast('Este pagamento mudou em outro aparelho. Confira e tente de novo.');
  l[i].pago=true;if(await gravar('fornecedores',id,'update',{pagamentos:l}))toast('Pagamento de '+rs(l[i].valor)+' marcado como pago.','Desfazer',()=>gravar('fornecedores',id,'update',{pagamentos:x.pagamentos}))}
function baixa(){
  const cel=v=>{let t=String(v??'');if(/^[=+\-@\t]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"'},num=v=>n(v).toFixed(2).replace('.',','),br=d=>valida(d)?d.split('-').reverse().join('/'):'';
  const c=contas(),gs=ITENS.flatMap(i=>D.gastos.filter(g=>itemG(g)===i[0]).sort(porOrdem)),L=gs.flatMap(aprovadosDo),solto=D.fornecedores.filter(f=>f.fase==='Contratado'&&!gastoDe(f)),
    linha=(g,f)=>[g?itemG(g):ITENS.at(-1)[0],g?.nome||'Sem gasto definido',f?'Aprovado':estado(g),f?.nome||'',f?num(f.valor):'',f?num(pagos(f)):'',f?num(Math.max(0,n(f.valor)-pagos(f))):'',tarefaDo(g)?.titulo||''];
  const ln=[['Item','Porcentagem','Previsto','Aprovado','Resta'],...ITENS.map(i=>{const d=conta1(i);return[i[0],num(fatia(i)),num(d.prev),num(d.ap),num(d.sobra)]}),[],
    ['Item','Gasto','Situação','Fornecedor','Aprovado','Pago','Falta pagar','Tarefa'],...gs.flatMap(g=>{const a=aprovadosDo(g);return a.length?a.map(f=>linha(g,f)):[linha(g)]}),...solto.map(f=>linha(null,f)),['Total','','','',num(c.total),num(c.pago),num(c.falta),''],[],
    ['Pagamentos'],['Fornecedor','Gasto','Valor','Vencimento','Situação'],...[...L,...solto].flatMap(x=>(x.pagamentos||[]).map(p=>[x.nome,gastoDe(x)?.nome||'',num(p.valor),br(p.vence),p.pago?'Pago':'A pagar']))];
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+ln.map(l=>l.map(cel).join(';')).join('\r\n')],{type:'text/csv'}));a.download='financeiro-casamento-'+hoje()+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}
$('baixar').onclick=baixa;
function vConvidados(){
  const G=D.convidados,b=$('busca').value.trim().toLowerCase(),fin=G.filter(g=>g.na_final),ampla=lista==='ampla',base=ampla?G:fin;
  const s=x=>soma(fin.filter(g=>g.convite===x)),et=x=>G.filter(g=>(g.etiqueta||SEM)===x);
  document.querySelectorAll('[data-lista]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.lista===lista));
  $('gente').innerHTML=nums(ampla?[['Na lista ampla',soma(G)],['Na lista final',soma(fin)],[SEM,soma(et(SEM))]]:[['Na final',soma(fin)],['Confirmados',s('Confirmado')],['Aguardando',s('Convidado')],['Não vão',s('Não vai')]]);
  $('gente').classList.toggle('tres',ampla);
  const ops=ampla?[['Todos'],...ETIQ.map(([e])=>[e,et(e).length]),[SEM,et(SEM).length],['Lado da Cintia'],['Lado do Junior']]:[['Todos'],...CONVITE.map(x=>[x]),['Lado da Cintia'],['Lado do Junior']];
  if(!ops.some(o=>o[0]===F.convidados))F.convidados='Todos';const f=F.convidados;chips('f-convidados',ops);
  const v=base.filter(g=>(f==='Todos'||(ampla?(g.etiqueta||SEM)===f:g.convite===f)||(f==='Lado da Cintia'&&g.lado==='Cintia')||(f==='Lado do Junior'&&g.lado==='Junior'))&&(!b||(g.nome+' '+(g.obs||'')).toLowerCase().includes(b))).sort((a,c)=>String(a.nome).localeCompare(String(c.nome),'pt-BR'));
  const fora=v.filter(g=>!g.na_final),sem=et(SEM).length;
  $('l-convidados').innerHTML=(ampla&&sem&&!b?`<button class="pri largo primeiro" data-etiquetar>Etiquetar ${sem===1?'1 convidado':sem+' convidados'}</button>`:'')+(v.length?`<p class="grupo">${pess(soma(v))} em ${v.length===1?'1 convite':v.length+' convites'}${ampla?'. Toque no círculo para pôr na lista final.':''}</p><ul class="cartao">${v.map(liGente).join('')}</ul>${ampla&&fora.length&&f!=='Todos'&&f!==SEM&&!b?`<button class="sec largo" data-todos-final>Pôr ${fora.length===1?'este':'estes '+fora.length} na lista final</button>`:''}`:
    !G.length?vazio('lirio','Copiem os nomes do bloco de notas ou do WhatsApp, um por linha, e colem de uma vez.','<button class="pri" data-colar>Colar vários nomes</button>'):!base.length?vazio('lirio','A lista final começa vazia. Na lista ampla, toquem no círculo de quem vocês vão convidar de fato.','<button class="pri" data-lista="ampla">Ir para a lista ampla</button>'):vazio('lirio','Ninguém encontrado.'));
  vConvidados.fora=fora.map(g=>g.id);
}
const etiqueta=e=>`<span class="etq ${ETIQ.find(x=>x[0]===e)?.[1]||''}">${esc(e||'Etiquetar')}</span>`;
async function varios(ids,m){for(const id of ids)if(!await gravar('convidados',id,'update',m))return false;return true}
/* folha para etiquetar: um convidado, ou todos os que faltam em sequência */
function etiquetar(id,seq){
  const g=D.convidados.find(x=>x.id===id);if(!g)return;const falta=seq?D.convidados.filter(x=>!x.etiqueta&&!seq.has(x.id)).length:0;
  folha(esc(g.nome),`${seq?`<p class="mudo">${falta===1?'Falta 1':'Faltam '+falta}</p>`:''}<div class="opcoes">${ETIQ.map(([e,c])=>`<button type="button" class="etq ${c}" data-poe="${e}" aria-pressed="${g.etiqueta===e}">${e}</button>`).join('')}${seq?'<button type="button" data-pula>Pular</button>':g.etiqueta?'<button type="button" data-poe="">Tirar etiqueta</button>':''}</div>`);
  const prox=()=>{const p=D.convidados.filter(x=>!x.etiqueta&&!seq.has(x.id)).sort((a,c)=>String(a.nome).localeCompare(String(c.nome),'pt-BR'))[0];if(p)etiquetar(p.id,seq);else{$('dlg').close();toast(seq.size?'Os que você pulou continuam sem etiqueta.':'Todos com etiqueta.')}};
  $('form').querySelectorAll('[data-poe]').forEach(b=>b.onclick=async()=>{$('form').querySelectorAll('button').forEach(x=>x.disabled=true);
    const ok=await gravar('convidados',id,'update',{etiqueta:b.dataset.poe});if(!$('dlg').open)return;
    if(!ok)return $('form').querySelectorAll('button').forEach(x=>x.disabled=false);seq?prox():$('dlg').close()});
  const pu=$('form').querySelector('[data-pula]');if(pu)pu.onclick=()=>{seq.add(id);prox()}}
const nums=l=>l.map(([a,b])=>`<div><b>${b}</b><span>${a}</span></div>`).join('');
const inicial=s=>esc([...String(s||'?').trim()][0]?.toUpperCase()||'?');
const COR={'Confirmado':'ok','Aceitou':'ok','Não vai':'tarde','Não pode':'tarde'};
function liGente(g){const pd=aba==='padrinhos',st=pd?g.pedido:g.convite;
  const am=!pd&&lista==='ampla';
  return `<li class="it">${am?`<button class="marca" role="checkbox" aria-checked="${!!g.na_final}" aria-label="Na lista final: ${esc(g.nome)}" data-final="${esc(g.id)}"><i></i></button>`:`<span class="bola" aria-hidden="true">${inicial(g.nome)}</span>`}<button class="corpo" data-abre="convidados/${esc(g.id)}"><span class="nome">${esc(g.nome)}</span><span class="meta">${!pd&&g.padrinho?'<span class="dec">Padrinhos</span>':''}${qtd(g)>1?`<span>${pess(qtd(g))}</span>`:''}<span>${g.lado==='Cintia'?'Lado da Cintia':g.lado==='Junior'?'Lado do Junior':'Dos dois'}</span>${g.obs?`<span>${esc(g.obs)}</span>`:''}</span></button>${am?`<button class="etq-bt" data-etq="${esc(g.id)}" aria-label="Etiqueta de ${esc(g.nome)}: ${esc(g.etiqueta||'nenhuma')}">${etiqueta(g.etiqueta)}</button>`:`<span class="selo ${COR[st]||''}">${esc(st)}</span>`}</li>`}
function vPadrinhos(){const P=D.convidados.filter(g=>g.padrinho),q=x=>P.filter(g=>g.pedido===x).length,f=F.padrinhos;
  $('n-padrinhos').innerHTML=nums([['Convites',P.length],['Aceitaram',q('Aceitou')],['Aguardando',q('Pedido feito')],['A pedir',q('A pedir')]]);
  chips('f-padrinhos',[['Todos'],...PEDIDO.map(x=>[x])]);
  const v=P.filter(g=>f==='Todos'||g.pedido===f).sort((a,c)=>String(a.nome).localeCompare(String(c.nome),'pt-BR'));
  $('l-padrinhos').innerHTML=v.length?`<ul class="cartao">${v.map(liGente).join('')}</ul>`:P.length?vazio('lirio','Ninguém neste filtro.'):vazio('lirio','Nenhum padrinho ou madrinha ainda. Colem os nomes ou marquem alguém na lista de convidados.','<button class="pri" data-colar>Colar nomes</button>')}
function vConvites(){$('l-convites').innerHTML=Object.keys(ARTE).map(k=>{const a=D.artes.find(x=>x.id===k);if(!a)return'';
  const e=ETAPAS.indexOf(a.fase),q=D.convidados.filter(g=>k==='geral'?g.na_final:g.padrinho).length,at=valida(a.prazo)&&e<5&&dist(a.prazo)<0;
  return `<div class="cartao convite"><h2>${ARTE[k]}</h2><p class="mudo">${q===1?'1 convite':q+' convites'}${k==='geral'?' na lista final':''}. <span class="${at?'tarde':''}">${valida(a.prazo)?(at?'Era para ':'Entregar até ')+curta(a.prazo)+'.':'Sem prazo de entrega.'}</span></p>
   <ol>${ETAPAS.slice(0,5).map((x,i)=>`<li class="${i<e?'foi':i===e?'agora':''}">${x}</li>`).join('')}</ol>
   <div class="acoes"><button class="sec" data-abre="artes/${k}">Editar</button>${e<5?`<button class="pri" data-avanca="${k}">Concluir etapa</button>`:'<span class="selo ok">Concluído</span>'}</div></div>`}).join('')}
const V={inicio:vInicio,padrinhos:vPadrinhos,convites:vConvites,tarefas:vTarefas,orcamentos:vOrcamentos,financeiro:vFinanceiro,convidados:vConvidados};
let pend=0;
function contaMenu(){const n={tarefas:D.tarefas.filter(t=>!t.feita).length,convidados:soma(D.convidados),padrinhos:D.convidados.filter(g=>g.padrinho).length,orcamentos:D.fornecedores.filter(x=>x.fase==='Orçamento recebido').length};
  document.querySelectorAll('[data-n]').forEach(e=>e.textContent=n[e.dataset.n]||'')}
/* número do ícone: tarefas abertas de quem entrou, com data limite em até 3 dias ou vencida (mesma regra da função avisos) */
const noPrazo=t=>!t.feita&&valida(t.prazo)&&dist(t.prazo)<=3&&(t.quem==='Os dois'||t.quem===eu?.papel);
function contaPrazo(){if(!eu||!pode)return;const k=D.tarefas.filter(noPrazo).length,b=$('n-prazo');b.hidden=!k;b.textContent=k;b.setAttribute('aria-label',k===1?'1 com prazo perto':k+' com prazo perto');
  (k?navigator.setAppBadge?.(k):navigator.clearAppBadge?.())?.catch?.(()=>{})}
function pinta(){if(pend)return;pend=requestAnimationFrame(()=>{pend=0;
  const a=document.activeElement,ch=a&&['data-feita','data-final','data-etq','data-abre','data-filtro'].find(x=>a.hasAttribute?.(x)),val=ch&&a.getAttribute(ch);
  V[aba]();contaMenu();contaPrazo();if(form&&$('orc-lista'))$('orc-lista').innerHTML=listaOrc();if(ch)[...document.querySelectorAll(`#${aba} [${ch}]`)].find(x=>x.getAttribute(ch)===val)?.focus({preventScroll:true})})}
function vai(t,sobe=true){aba=TABS.includes(t)?t:'inicio';TABS.forEach(x=>$(x).hidden=x!==aba);fechaMenu();
  $('titulo').textContent=TITULO[aba];
  document.querySelectorAll('#menu [data-tab],#barra [data-tab]').forEach(b=>b.dataset.tab===aba?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  if(sobe)scrollTo(0,0);pinta()}
/* menu lateral: gaveta no celular, fixo no computador */
const largo=matchMedia('(min-width:900px)');
function estadoMenu(ab){const m=$('menu');m.classList.toggle('aberto',ab);m.inert=!ab&&!largo.matches;$('veu').hidden=!ab;$('abre-menu').setAttribute('aria-expanded',ab)}
function fechaMenu(){const tinha=$('menu').classList.contains('aberto');estadoMenu(false);if(tinha)$('abre-menu').focus({preventScroll:true})}
$('abre-menu').onclick=()=>{estadoMenu(true);$('menu').querySelector('button').focus()};$('veu').onclick=fechaMenu;
largo.addEventListener('change',()=>estadoMenu(false));
addEventListener('keydown',e=>{if(e.key==='Escape'&&$('menu').classList.contains('aberto'))fechaMenu()});
let toqueX=null;$('menu').addEventListener('touchstart',e=>toqueX=e.touches[0].clientX,{passive:true});
$('menu').addEventListener('touchend',e=>{if(toqueX!==null&&toqueX-e.changedTouches[0].clientX>60)fechaMenu();toqueX=null},{passive:true});
/* folha do botão de adicionar */
function folha(titulo,html){form={tipo:'folha'};$('form').innerHTML=`<h2 id="dlg-t">${titulo}</h2>${html}<div class="acoes"><button type="button" class="sec" data-fecha>Fechar</button></div>`;if(!$('dlg').open)$('dlg').showModal()}
const OPC=[['convidados','Convidado','data-novo="convidados"'],['padrinhos','Padrinho ou madrinha','data-novo="padrinhos"'],['colar','Colar vários nomes','data-colar'],['tarefas','Tarefa','data-novo="tarefas"'],['orcamentos','Orçamento','data-novo="fornecedores"'],['financeiro','Gasto','data-novo="gastos"']];
$('mais').onclick=()=>folha('Adicionar',`<div class="opcoes">${OPC.map(([i,t,a])=>`<button type="button" ${a}>${ic(i)}${t}</button>`).join('')}</div>`);
$('instalar').onclick=()=>{fechaMenu();folha('Instalar no celular','<ol class="passo"><li>No iPhone, abra este endereço no Safari. No Android, no Chrome.</li><li>Toque em Compartilhar no iPhone, ou no menu de três pontos no Android.</li><li>Escolha "Adicionar à Tela de Início".</li></ol><p class="mudo">O app passa a abrir em tela cheia, com o símbolo de vocês como ícone.</p>')};
if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)$('instalar').hidden=true;
addEventListener('hashchange',()=>vai(location.hash.slice(1)));

/* ---------- formulários ---------- */
const op=(l,v)=>l.map(x=>`<option${x===v?' selected':''}>${esc(x)}</option>`).join('');
const pagLinha=(p={})=>`<div class="pag"><label>Valor<input name="p-valor" inputmode="decimal" value="${esc(p.txt??campo(p.valor))}"></label><label>Vencimento<input name="p-vence" type="date" value="${esc(p.vence)}"></label><label class="caixa"><input name="p-pago" type="checkbox"${p.pago?' checked':''}>Pago</label><button type="button" class="link" data-tira aria-label="Remover pagamento">Tirar</button></div>`;
const CAMPOS={
 tarefas:x=>`<label>Tarefa<input name="titulo" maxlength="200" value="${esc(x.titulo)}"></label><div class="dupla"><label>Quem cuida<select name="quem">${op(QUEM,x.quem||'Os dois')}</select></label><label>Prazo<input name="prazo" type="date" value="${esc(x.prazo)}"></label></div>${x.prazo?`<p class="mudo">Aviso ${!x.quem||x.quem==='Os dois'?'para os dois':'só para '+esc(x.quem)}: 3 dias antes, na véspera, no dia e se passar do prazo.</p>`:''}${x.meses&&!x.prazo?`<p class="mudo">${valida(cfg.data)?`Prazo sugerido: ${curta(prazo(x).d)} (para receber avisos, preencha a data)`:'O prazo sugerido aparece quando a data do casamento for definida.'}</p>`:''}${x.id?blocoOrc():''}<label class="caixa"><input name="decisao" type="checkbox"${x.decisao?' checked':''}>Precisamos decidir juntos</label><label>Observações<textarea name="obs" maxlength="4000">${esc(x.obs)}</textarea></label>`,
 fornecedores:x=>`<label>Fornecedor<input name="nome" maxlength="120" value="${esc(x.nome)}"></label><div class="dupla"><label>Valor total (R$)<input name="valor" inputmode="decimal" value="${esc(x.valorTxt??campo(x.valor))}"></label><label>Gasto<select name="gasto">${gastoDe(x)?'':'<option value="">Escolha</option>'}${ITENS.map(i=>{const l=D.gastos.filter(g=>itemG(g)===i[0]).sort(porOrdem);return l.length?`<optgroup label="${i[0]}">${l.map(g=>`<option value="${esc(g.id)}"${g.id===x.gasto?' selected':''}>${esc(g.nome)}</option>`).join('')}</optgroup>`:''}).join('')}</select></label></div><details class="mais"${x.id?' open':''}><summary>Detalhes</summary><div><label>Detalhes do orçamento<textarea name="obs" maxlength="4000" placeholder="O que está incluso, condições, prazo">${esc(x.obs)}</textarea></label><div class="dupla"><label>Situação<select name="fase">${FASE.map(k=>`<option value="${k}"${k===(x.fase||FASE[0])?' selected':''}>${FN[k]}</option>`).join('')}</select></label><label>Contato<input name="contato" maxlength="200" placeholder="Telefone ou Instagram" value="${esc(x.contato)}"></label></div><div><p style="font-size:15px;margin-bottom:6px">Pagamentos</p><div id="pags">${(x.pagamentos||[]).map(pagLinha).join('')}</div><button type="button" class="sec" data-mais>Adicionar pagamento</button></div></div></details>`,
 gastos:x=>{const t=tarefaDo(x),f=`<label>Gasto<input name="nome" maxlength="120" value="${esc(x.nome)}"></label><label>Item do Financeiro<select name="item">${op(ITENS.map(i=>i[0]),x.item||ITENS.at(-1)[0])}</select></label><label>Tarefa<select name="tarefa">${t||x.id?'':'<option value="nova">Criar uma tarefa para ele</option>'}<option value=""${x.id&&!t?' selected':''}>Sem tarefa, só reserva</option>${D.tarefas.filter(y=>!y.feita||y===t).sort(ordem).map(y=>`<option value="${esc(y.id)}"${y===t?' selected':''}>${esc(y.titulo)}</option>`).join('')}</select></label>`;
  return x.id?`${blocoOrc()}<details class="mais"><summary>Editar gasto</summary><div>${f}</div></details>`:f},
 convidados:x=>`<label>Nome<input name="nome" maxlength="160" placeholder="Pessoa, casal ou família" value="${esc(x.nome)}"></label><div class="dupla"><label>Quantas pessoas<input name="pessoas" type="number" min="1" max="50" value="${esc(x.pessoas??1)}"></label><label>Etiqueta<select name="etiqueta"><option value="">${SEM}</option>${op(ETIQ.map(e=>e[0]),x.etiqueta)}</select></label><label class="caixa"><input name="na_final" type="checkbox"${x.na_final?' checked':''}>Na lista final</label><label>Convite<select name="convite">${op(CONVITE,x.convite||'A convidar')}</select></label><label class="caixa"><input name="padrinho" type="checkbox"${x.padrinho?' checked':''}>É padrinho ou madrinha</label><label class="so-padrinho">Pedido<select name="pedido">${op(PEDIDO,x.pedido||'A pedir')}</select></label><label>De quem é<select name="lado">${op(QUEM,x.lado||'Os dois')}</select></label><label>Telefone<input name="fone" type="tel" maxlength="40" value="${esc(x.fone)}"></label></div><label>Observações<textarea name="obs" maxlength="2000" placeholder="Restrição alimentar, mora longe, precisa de hospedagem">${esc(x.obs)}</textarea></label>`,
 cfg:x=>`<div class="dupla"><label>Data do casamento<input name="data" type="date" value="${esc(x.data)}"></label><label>Horário<input name="hora" type="time" value="${esc(x.hora)}"></label></div><label class="caixa"><input name="hora_certa" type="checkbox"${x.hora_certa?' checked':''}>Horário confirmado</label><label>Local<input name="local" maxlength="160" value="${esc(x.local)}"></label><label>Teto de gastos (R$)<input name="teto" inputmode="decimal" value="${esc(x.tetoTxt??campo(x.teto))}"></label>`,
 artes:x=>`<label>Etapa atual<select name="fase">${op(ETAPAS,x.fase)}</select></label><label>Entregar até<input name="prazo" type="date" value="${esc(x.prazo)}"></label><label>Link da arte<input name="link" type="url" maxlength="500" placeholder="https://" value="${esc(x.link)}"></label>${/^https:\/\//.test(x.link||'')?`<a href="${esc(x.link)}" target="_blank" rel="noopener noreferrer">Abrir a arte</a>`:''}<label>Texto e observações<textarea name="obs" maxlength="4000">${esc(x.obs)}</textarea></label>`,
 colar:x=>`<label>Um nome por linha<textarea name="nomes" style="min-height:200px">${esc(x.nomes)}</textarea></label><label>De quem são<select name="lado">${op(QUEM,x.lado||'Os dois')}</select></label><label>Etiqueta<select name="etiqueta"><option value="">${SEM}</option>${op(ETIQ.map(e=>e[0]),x.etiqueta)}</select></label><label class="caixa"><input name="padrinho" type="checkbox"${x.padrinho?' checked':''}>São padrinhos e madrinhas</label><p class="mudo">Cada linha entra como 1 pessoa, ainda a convidar. Nomes que já estão na lista são ignorados.</p>`
};
const TIT={gastos:'gasto',tarefas:'tarefa',fornecedores:'orçamento',convidados:'convidado'};
function abre(tipo,id,rasc){
  const x=rasc||(tipo==='cfg'?cfg:id?D[tipo].find(i=>i.id===id):{});if(!x)return;
  fechaMenu();form={tipo,id,antes:null};
  const t=tipo==='cfg'?'O casamento':tipo==='gastos'&&id?esc(x.nome):tipo==='artes'?ARTE[id]:tipo==='colar'?'Colar vários nomes':(id?'Editar ':'Novo ').replace('Novo ',tipo==='tarefas'?'Nova ':'Novo ')+TIT[tipo];
  $('form').innerHTML=`<h2 id="dlg-t">${t}</h2>${CAMPOS[tipo](x)}<p id="erro" role="alert"></p><div class="acoes">${id&&tipo!=='artes'?'<button type="button" class="link apagar" data-apagar>Apagar</button>':''}<button type="button" class="sec" data-fecha>Cancelar</button><button class="pri">Salvar</button></div>`;
  const orig=tipo==='cfg'?cfg:id?D[tipo].find(i=>i.id===id):null;form.antes=orig?JSON.parse(JSON.stringify(orig)):null;
  if(!$('dlg').open)$('dlg').showModal();
}
function cru(){ /* valores como digitados, também usados no rascunho */
  const o={};$('form').querySelectorAll('[name]:not([name^=p-])').forEach(e=>o[e.name]=e.type==='checkbox'?e.checked:e.value.trim());
  if(form.tipo==='fornecedores')o.pagamentos=[...$('form').querySelectorAll('.pag')].map(l=>{const g=k=>l.querySelector(`[name=p-${k}]`);return{txt:g('valor').value,vence:g('vence').value,pago:g('pago').checked}});
  return o}
const convida=(id,t)=>{if(/^(contratar|encomendar|comprar|alugar)\b/i.test(t.titulo))toast('Tarefa criada.','Ligar a um gasto',()=>abre('gastos',null,{nome:semVerbo(t.titulo),tarefa:id}))};
async function salva(){
  const{tipo,id,antes}=form,o=cru(),erro=m=>{$('erro').textContent=m;if(/pagamento/i.test(m))$('form').querySelector('details').open=true};erro('');
  if(tipo==='tarefas'&&!o.titulo)return erro('Escreva a tarefa.');
  if(tipo==='gastos'&&!o.nome){$('form').querySelector('details')?.setAttribute('open','');return erro('Escreva o nome do gasto.')}
  if($('o-nome')&&oCampos.some(i=>$(i).value.trim())&&!await lanca())return; /* orçamento digitado e ainda não inserido vai junto */
  if(tipo==='convidados'){if(!o.nome)return erro('Escreva o nome.');o.pessoas=Math.min(50,Math.max(1,Math.round(+o.pessoas)||1));if(o.convite!=='A convidar')o.na_final=true}
  if(tipo==='artes'&&o.link&&!/^https:\/\//.test(o.link))return erro('O link precisa começar com https://');
  if(tipo==='cfg'){o.teto=lerValor(o.teto);if(o.teto===null)return erro('Confira o teto. Exemplo: 12.500,00')}
  if(tipo==='fornecedores'){if(!o.nome)return erro('Escreva o nome do fornecedor.');o.valor=lerValor(o.valor);if(o.valor===null)return erro('Confira o valor total. Exemplo: 12.500,00');
    if(o.fase==='Contratado'&&!o.valor)return erro('Informe o valor antes de aprovar.');
    if(!o.gasto)return erro('Escolha o gasto deste orçamento.');
    o.pagamentos=o.pagamentos.map(p=>({valor:lerValor(p.txt),vence:p.vence,pago:p.pago}));if(o.pagamentos.some(p=>p.valor===null))return erro('Confira o valor dos pagamentos.');
    o.pagamentos=o.pagamentos.filter(p=>p.valor||p.vence);const s=o.pagamentos.reduce((a,p)=>a+p.valor,0);
    if(s>o.valor+.004)return erro(`Os pagamentos somam ${rs(s)}, mais que o valor total.`)}
  const bt=$('form').querySelector('.acoes .pri');bt.disabled=true;let ok=true;
  if(tipo==='colar'){
    const ja=new Set(D.convidados.map(g=>String(g.nome).toLowerCase())),nv=[];
    o.nomes.split('\n').map(l=>l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/,'').trim().slice(0,160)).forEach(l=>{if(l&&!ja.has(l.toLowerCase())){ja.add(l.toLowerCase());nv.push(l)}});
    if(!nv.length){bt.disabled=false;return erro('Nenhum nome novo para adicionar.')}
    let k=0;for(const nome of nv){bt.textContent=`Salvando ${k+1} de ${nv.length}`;if(!await gravar('convidados',novoId(),'insert',{nome,pessoas:1,convite:'A convidar',lado:o.lado,padrinho:o.padrinho,pedido:'A pedir',etiqueta:o.etiqueta,fone:'',obs:''})){ok=false;break}k++}
    if(ok)toast(k===1?'1 convite adicionado.':k+' convites adicionados.');else if(k)erro(`${k} de ${nv.length} foram salvos. Salve de novo para completar.`);
  }else if(tipo==='cfg'){ok=await gravar('config','casamento','update',o)}
  else if(id){const m={};for(const k in o)if(JSON.stringify(o[k])!==JSON.stringify(antes?.[k]))m[k]=o[k];if(Object.keys(m).length)ok=await gravar(tipo,id,'update',m)}
  else{const nv=novoId();
    if(tipo==='gastos'&&o.tarefa==='nova'){const tn=novoId(),c=o.nome;ok=await gravar('tarefas',tn,'insert',{titulo:('Contratar '+(/^.[A-ZÀ-Ý]/.test(c)?c:c.charAt(0).toLowerCase()+c.slice(1))).slice(0,200),quem:'Os dois',prazo:'',decisao:false,obs:'',feita:false,criada:hoje()});if(ok)o.tarefa=tn}
    if(ok)ok=await gravar(tipo,nv,'insert',tipo==='tarefas'?{...o,feita:false,criada:hoje()}:o);if(ok&&tipo==='tarefas')$('dlg').close(),convida(nv,o)}
  bt.disabled=false;bt.textContent='Salvar';if(ok&&$('dlg').open)$('dlg').close();
}
async function sugere(){
  const nv=SUGESTOES.map((s,i)=>[s,'sug-'+i]).filter(([,id])=>!D.tarefas.some(t=>t.id===id));
  if(!pode)return toast('Ainda sem conexão com os dados.');
  try{await q(db.from('tarefas').upsert(nv.map(([[titulo,meses,dec],id])=>({id,titulo,meses,decisao:!!dec,quem:'Os dois',criada:hoje()})),{onConflict:'id',ignoreDuplicates:true}));await puxa('tarefas')}
  catch{return toast('Não consegui montar a lista. Tente de novo.')}
  toast(nv.length+' tarefas adicionadas. Apaguem o que não fizer sentido.');vai('tarefas')}

/* ---------- eventos ---------- */
document.addEventListener('click',async ev=>{
  /* o valor e o selo ao lado do nome também abrem a linha */
  const b=ev.target.closest('button')||ev.target.closest('li.it,.orc .it')?.querySelector('.corpo[data-abre]');if(!b)return;const d=b.dataset;
  if(d.tab){if(location.hash.slice(1)!==d.tab)location.hash=d.tab;vai(d.tab)}
  else if(d.abre){const[c,i]=d.abre.split('/');salta(c,i)}
  else if(d.orca){salta('gastos',d.orca);const i=$('o-nome');if(i){i.focus({preventScroll:true});i.closest('.novo-orc').scrollIntoView({block:'center'})}}
  else if('lanca'in d)lanca();
  else if('det'in d){const ab=$('o-det').hidden;detalhes(ab);if(ab)$('o-obs').focus()}
  else if('gasto'in d){const t=D.tarefas.find(x=>x.id===form.id);salta('gastos',null,{nome:semVerbo(t.titulo),tarefa:t.id})}
  else if(d.conclui){b.disabled=true;await conclui(d.conclui);b.disabled=false}
  else if(d.novo)d.novo==='padrinhos'?abre('convidados',null,{padrinho:true}):abre(d.novo);
  else if(d.aprova||d.recusa){b.disabled=true;await(d.aprova?aprova(d.aprova):recusa(d.recusa));b.disabled=false}
  else if(d.paga){b.disabled=true;b.setAttribute('aria-checked','true');await paga(d.paga);pinta()}
  else if(d.avanca){const a=D.artes.find(x=>x.id===d.avanca),e=ETAPAS.indexOf(a?.fase);if(a&&e<5&&!b.disabled){b.disabled=true;const de=a.fase;if(await gravar('artes',a.id,'update',{fase:ETAPAS[e+1]}))toast('Etapa concluída: '+de.toLowerCase()+'.','Desfazer',()=>gravar('artes',d.avanca,'update',{fase:de}))}}
  else if('cfg'in d)abre('cfg');
  else if('divide'in d)editaDivisao();
  else if('colar'in d)abre('colar',null,{padrinho:aba==='padrinhos'});
  else if('sugerir'in d||b.id==='sugerir'){b.disabled=true;await sugere();b.disabled=false}
  else if(d.feita){const t=D.tarefas.find(x=>x.id===d.feita);if(t){const m={feita:!t.feita,feita_em:t.feita?null:new Date().toISOString()};Object.assign(t,m);pinta();gravar('tarefas',t.id,'update',m)}}
  else if(d.lista){lista=d.lista;F.convidados='Todos';pinta()}
  else if(d.final){const g=D.convidados.find(x=>x.id===d.final);if(g){const m={na_final:!g.na_final};if(!m.na_final&&g.convite!=='A convidar')return toast('Esta pessoa já foi convidada. Mude o convite dela antes de tirar.');Object.assign(g,m);pinta();gravar('convidados',g.id,'update',m)}}
  else if(d.etq)etiquetar(d.etq);
  else if('etiquetar'in d){const p=D.convidados.filter(x=>!x.etiqueta).sort((a,c)=>String(a.nome).localeCompare(String(c.nome),'pt-BR'))[0];if(p)etiquetar(p.id,new Set())}
  else if('todosFinal'in d){const ids=[...vConvidados.fora];b.disabled=true;b.textContent='Salvando…';if(await varios(ids,{na_final:true}))toast((ids.length===1?'1 convite':ids.length+' convites')+' na lista final.','Desfazer',()=>varios(ids,{na_final:false}));else pinta()}
  else if(d.filtro){F[aba]=d.filtro;pinta()}
  else if('fecha'in d)$('dlg').close();
  else if('mais'in d){$('pags').insertAdjacentHTML('beforeend',pagLinha());$('pags').lastElementChild.querySelector('input').focus()}
  else if('tira'in d)b.closest('.pag').remove();
  else if('apagar'in d){const{tipo,id}=form;if(tipo==='gastos'&&D.fornecedores.some(f=>f.gasto===id))return toast('Este gasto tem orçamentos. Apague ou mude o gasto deles antes.');$('dlg').close();apagar(tipo,id)}
});
$('form').addEventListener('submit',e=>{e.preventDefault();if(form.tipo!=='folha')salva()});
$('form').addEventListener('keydown',e=>{if(e.key==='Enter'&&['o-nome','o-valor'].includes(e.target.id)){e.preventDefault();lanca()}});
$('dlg').addEventListener('close',()=>{if($('dlg').open)return;const v=form?.volta;form=null;$('form').innerHTML='';document.body.append($('toast'));if(v)volta(v);pinta()});
$('rapido').addEventListener('submit',async e=>{e.preventDefault();const i=$('r-tarefa'),titulo=i.value.trim();if(!titulo)return i.focus();
  i.value='';const quem=QUEM.includes(F.tarefas)?F.tarefas:'Os dois',id=novoId();
  if(await gravar('tarefas',id,'insert',{titulo,quem,prazo:'',decisao:F.tarefas==='Decisões',obs:'',feita:false,criada:hoje()}))convida(id,{titulo});else if(!i.value)i.value=titulo});
$('busca').addEventListener('input',pinta);

/* ---------- acesso ---------- */
const TX={entrar:['Entrar','Entre para organizar o casamento.'],novo:['Criar meu acesso','Use o código que você recebeu para criar seu acesso.'],senha:['Trocar senha','Use o código que você recebeu para escolher uma senha nova.']};
const abriu=()=>$('abertura').classList.add('fim');
function telaEntrar(m='entrar',msg=''){abriu();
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
  form={tipo:'folha'};$('form').innerHTML=`<h2 id="dlg-t">Acesso ao app</h2><p>O app gera um código que vale 7 dias e só pode ser usado uma vez. Quem entra vê e edita tudo.</p>
   <div style="display:grid;gap:8px">${m.length<2?'<button type="button" class="pri" data-cod="">Dar acesso a outra pessoa</button>':''}${m.map(x=>`<button type="button" class="sec" data-cod="${esc(x.user_id)}">Nova senha para ${esc(x.nome)}</button>`).join('')}</div><div id="cod"></div><div class="acoes"><button type="button" class="sec" data-fecha>Fechar</button></div>`;
  $('form').querySelectorAll('[data-cod]').forEach(b=>b.onclick=async()=>{b.disabled=true;
    try{const c=(await q(db.rpc('criar_convite',b.dataset.cod?{para:b.dataset.cod}:{}))).match(/.{4}/g).join('-');
      $('cod').innerHTML=`<p class="codigo">${esc(c)}</p><p class="mudo">${b.dataset.cod?'Abra o app, toque em "Esqueci a senha" e use este código.':'A pessoa abre o app, toca em "Tenho um código" e cria o próprio acesso.'}</p>`}
    catch{toast('Não consegui gerar o código. Tente de novo.')}b.disabled=false});
  $('dlg').showModal()}
$('convidar').onclick=()=>{fechaMenu();codigo()};
$('sair').onclick=async()=>{await desliga().catch(()=>{});navigator.clearAppBadge?.()?.catch?.(()=>{});await db.auth.signOut({scope:'local'});location.reload()};

/* ---------- avisos no celular ---------- */
const temPush='serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
const instalado=()=>matchMedia('(display-mode: standalone)').matches||!!navigator.standalone;
const guarda=(k,v)=>{try{return v===undefined?localStorage.getItem(k):localStorage.setItem(k,v)}catch{return null}};
const inscricao=async()=>temPush?(await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription():null;
const funcao=async corpo=>{const{data,error}=await db.functions.invoke('avisos',{body:corpo});if(error){const c=await error.context?.json?.().catch(()=>null);throw{dito:c?.erro}}return data};
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function inscreve(){const{chave}=await funcao({acao:'chave'}),reg=await navigator.serviceWorker.ready;
  const s=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(chave)}),j=s.toJSON();
  try{await q(db.rpc('registra_aparelho',{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth}))}catch(e){await s.unsubscribe().catch(()=>{});throw e}
  guarda('avisos','sim');return s}
async function desliga(){const s=await inscricao();guarda('avisos','nao');if(!s)return;await q(db.rpc('remove_aparelho',{p_endpoint:s.endpoint}));await s.unsubscribe()}
async function estadoAvisos(){const on=temPush&&Notification.permission==='granted'&&!!await inscricao().catch(()=>null);
  $('avisos-est').textContent=on?'Ligados':'Desligados';$('chama-avisos').hidden=on||!temPush||!instalado()||Notification.permission==='denied'||guarda('avisos')==='nao';return on}
/* a permissão precisa ser pedida direto no toque, antes de qualquer espera */
async function liga(b){b.disabled=true;try{
    if(await Notification.requestPermission()!=='granted')return telaAvisos();
    const s=await inscreve();await telaAvisos();const r=await funcao({acao:'teste',endpoint:s.endpoint});if(r?.ok)toast('Avisos ligados. Mandei um de teste para este aparelho.')
  }catch(e){toast(e?.dito||'Não consegui ligar os avisos. Confira a internet e tente de novo.');estadoAvisos()}finally{b.disabled=false}}
async function telaAvisos(){const on=await estadoAvisos(),neg=temPush&&Notification.permission==='denied';
  folha('Avisos no celular',`<p>Às 9h, quem cuida da tarefa recebe um aviso 3 dias antes da data limite, na véspera, no dia e se o prazo passar. Tarefa dos dois avisa os dois.</p>${
    !temPush?'<p class="mudo">Neste aparelho, os avisos só funcionam com o app instalado. No iPhone, abra este endereço no Safari, toque em Compartilhar, escolha "Adicionar à Tela de Início" e abra o app pelo ícone. É preciso iOS 16.4 ou mais novo.</p>':
    neg?'<p class="mudo">Os avisos estão bloqueados neste aparelho. No iPhone, abra Ajustes, Notificações, Casamento e permita. Depois volte aqui.</p>':
    on?'<p class="ok">Ligados neste aparelho.</p><button type="button" class="sec" id="av-teste">Mandar um aviso de teste</button><button type="button" class="link" id="av-nao">Desligar neste aparelho</button>':
    '<p class="mudo">Cada um liga no próprio celular.</p><button type="button" class="pri" id="av-sim">Ligar avisos</button>'}`);
  const lig=(id,fn)=>{if($(id))$(id).onclick=e=>fn(e.currentTarget)};lig('av-sim',liga);
  lig('av-teste',async b=>{b.disabled=true;try{await funcao({acao:'teste',endpoint:(await inscricao()).endpoint});toast('Aviso enviado.')}catch(e){toast(e?.dito||'Não consegui enviar. Tente de novo.')}b.disabled=false});
  lig('av-nao',async b=>{b.disabled=true;try{await desliga();await telaAvisos()}catch{toast('Não consegui desligar. Tente de novo.');b.disabled=false}})}
$('avisos').onclick=()=>{fechaMenu();telaAvisos()};$('avisos-sim').onclick=e=>liga(e.currentTarget);
$('avisos-nao').onclick=()=>{guarda('avisos','nao');estadoAvisos();toast('Quando quiser, ligue em Avisos no celular, no menu.')};
/* o endereço do aparelho pode mudar: confere a cada abertura */
async function confereAvisos(){if(temPush&&Notification.permission==='granted'&&guarda('avisos')==='sim')await inscreve().catch(()=>{});await estadoAvisos()}
if('serviceWorker'in navigator)navigator.serviceWorker.addEventListener('message',e=>{if(e.data?.ir&&!$('app').hidden&&!$('dlg').open)vai(e.data.ir)});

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
  let m;try{m=await q(db.from('membros').select('*').eq('user_id',session.user.id))}catch{}
  eu=m?.[0]||null;if(m&&!m.length){await db.auth.signOut({scope:'local'});return telaEntrar('entrar','Este login não tem acesso ao app.')}
  $('entrar').hidden=true;$('entrar').innerHTML='';$('app').hidden=false;$('eu').textContent=eu?'Você entrou como '+eu.nome:'';
  setTimeout(abriu,4000);aviso('Carregando os dados de vocês…');vai(location.hash.slice(1),false);await atualiza();abriu();acompanha();confereAvisos()}
db.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT'&&!$('app').hidden)setTimeout(()=>telaEntrar(),0)});
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
inicia();
